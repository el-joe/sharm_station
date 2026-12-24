<?php

namespace App\Services\Pricing;

use App\DTOs\Pricing\QuoteLineData;
use App\DTOs\Pricing\QuoteResultData;
use App\DTOs\Pricing\RoomAllocationData;
use App\DTOs\Pricing\RoomQuoteRequestData;
use App\Enums\RoomAvailabilityStatus;
use App\Enums\RoomPricingMode;
use App\Enums\ServiceType;
use App\Models\ChildPolicy;
use App\Models\Room;
use App\Models\RoomAvailability;
use App\Models\RoomMealPlan;
use App\Services\CurrencyService;
use App\Services\NationalityService;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Collection;

/**
 * Accommodation stay pricing (SRS 6.4, 6.6, 7.2–7.4, 3.8, 3.9): one or more rooms of the same building, each night
 * priced on its own — a date override, else the nationality/season matrix (group season → all-groups season →
 * group base → room base) — plus extra beds and cots. Per-person rooms price every guest with the children policy.
 * Allocation rules of SRS 7.2 are enforced here for quotes and bookings alike. No partner commission on accommodation.
 */
class RoomPricingEngine
{
    use BuildsQuotes;

    public const MAX_ROOMS = 10;

    public function __construct(
        private readonly PriceResolver $prices,
        private readonly CommissionResolver $commissions,
        private readonly NationalityService $nationalities,
        private readonly CurrencyService $currencies,
    ) {}

    /**
     * Single-room quote (legacy payload, room page widget).
     */
    public function quote(Room $room, RoomQuoteRequestData $request): QuoteResultData
    {
        return $this->quoteRooms(new Collection([$room]), $request->forRoom($room->id));
    }

    /**
     * Quote of every room of the request; rooms missing from $rooms are reported as unavailable.
     *
     * @param  Collection<int, Room>  $rooms
     */
    public function quoteRooms(Collection $rooms, RoomQuoteRequestData $request): QuoteResultData
    {
        $rooms->loadMissing(['building.childPolicy.bands', 'childPolicy.bands', 'seasonPrices', 'productPrices', 'mealPlans']);
        $rooms = $rooms->keyBy('id');

        // Accommodation has no partner commission (CR-11): partners pay the customer price.
        $this->beginQuote($request->partner, null, $request->nationalityGroupId, $request->nationalityCode);
        $nights = $request->nights();

        $this->validateDates($request, $nights);
        $this->validateParty($rooms, $request);
        $this->checkPartnerRelease(24 * (int) $rooms->first()?->building?->release_days, $request->checkIn, 'check_in');

        $lines = [];
        $seasonNames = [];
        $summaries = [];
        $taxNights = 0;
        $unitsAsked = [];

        foreach ($request->rooms as $index => $allocation) {
            /** @var Room|null $room */
            $room = $rooms->get($allocation->roomId);

            if ($room === null) {
                $this->addError($request->multiRoom ? "rooms.{$index}.room_id" : 'room_id', __('allocation.room_unavailable'));

                continue;
            }

            $this->validateRoom($room, $allocation, $index, $request, $nights);

            if ($nights < 1) {
                continue;
            }

            $unitsAsked[$room->id] = ($unitsAsked[$room->id] ?? 0) + 1;
            $priced = $this->priceRoom($room, $allocation, $index, $request, $unitsAsked[$room->id]);
            array_push($lines, ...$priced['lines']);
            array_push($seasonNames, ...$priced['seasons']);
            $summaries[] = $priced['summary'];
            $taxNights += $nights;
        }

        $building = $rooms->first()?->building;

        if ($building !== null && ! $building->taxes_included && $building->tax_per_night !== null && $taxNights > 0) {
            $lines[] = $this->line(QuoteLineData::TYPE_TAX, __('pricing.taxes'), $taxNights, (float) $this->prices->toBase($rooms->first(), $building->tax_per_night), [], commissionable: false);
        }

        $seasonNames = array_values(array_unique($seasonNames));
        $first = $rooms->get($request->rooms[0]->roomId ?? 0) ?? $rooms->first();

        return $this->buildResult(
            serviceType: ServiceType::Accommodation,
            lines: $lines,
            seasonName: $seasonNames === [] ? null : implode(', ', $seasonNames),
            depositPercent: (float) ($building->deposit_percent ?? 0),
            currency: $request->currency,
            context: [
                'room_id' => $first?->id,
                'building_id' => $building?->id,
                'pricing_mode' => $first?->pricing_mode->value,
                'check_in' => $request->checkIn->toDateString(),
                'check_out' => $request->checkOut->toDateString(),
                'nights' => max($nights, 0),
                'adults' => $request->adults,
                'children' => $request->children,
                'child_ages' => $request->childAges,
                'rooms' => $summaries,
                'tax_included' => (bool) ($building->taxes_included ?? true),
                'tax_per_night' => $building === null || $building->taxes_included ? null : $this->prices->toBase($rooms->first(), $this->nullableFloat($building->tax_per_night)),
            ],
        );
    }

    /**
     * Customer price of each night of the stay for a room (override, else nationality/season matrix), with the
     * units still free each night (0 when closed; bookings and holds of $ignoreBookingId do not count) and whether
     * the night blocks a stay in one unit.
     *
     * @return list<array{date: CarbonImmutable, price: float, season: string|null, source: string|null, free: int, blocked: bool}>
     */
    public function nightlyPrices(Room $room, CarbonImmutable $checkIn, CarbonImmutable $checkOut, ?int $nationalityGroupId, ?int $ignoreBookingId = null): array
    {
        $days = max(1, (int) $checkIn->diffInDays($checkOut, false));
        $availability = $room->relationLoaded('availability')
            ? $room->availability
            : $room->availability()->whereBetween('date', [$checkIn->toDateString(), $checkIn->addDays($days - 1)->toDateString()])->get();
        $availability = $availability->groupBy(fn (RoomAvailability $day): string => $day->date->toDateString());
        $nights = [];

        for ($night = $checkIn; $night->lt($checkOut); $night = $night->addDay()) {
            $rows = $availability->get($night->toDateString(), collect());
            $override = $this->prices->toBase($room, $this->nullableFloat($rows->firstWhere('unit', 1)?->price_override ?? $rows->whereNotNull('price_override')->first()?->price_override));
            $prices = $override === null ? $this->prices->resolve($room, $nationalityGroupId, $night) : null;
            $season = $prices?->season();
            $taken = $rows->filter(fn (RoomAvailability $day): bool => $day->blocksBooking() && ($ignoreBookingId === null || $day->booking_id !== $ignoreBookingId));
            $free = $taken->contains('status', RoomAvailabilityStatus::Closed) ? 0 : max(0, $room->units - $taken->count());

            $nights[] = [
                'date' => $night,
                'price' => $override ?? $prices?->night() ?? (float) $this->prices->toBase($room, $room->base_price),
                'season' => $season !== null ? (string) $season->name : null,
                'source' => $override !== null ? 'date_override' : $prices?->source('price_per_night')?->value,
                'free' => $free,
                'blocked' => $free < 1,
            ];
        }

        return $nights;
    }

    /**
     * Estimated price of the whole stay in one room for a listing (EUR): every night priced by its own season or
     * date override, like the quote. Per-person rooms count the party as adults up to the room's capacity; extras,
     * child bands and taxes are left to the quote.
     */
    public function estimateStay(Room $room, CarbonImmutable $checkIn, CarbonImmutable $checkOut, int $guests, ?int $nationalityGroupId): float
    {
        $adults = max(1, min($guests, (int) $room->max_total));

        return $this->stayTotal($room, $this->nightlyPrices($room, $checkIn, $checkOut, $nationalityGroupId), $adults, []);
    }

    /**
     * Price of one guest for one night in a per-person room, children by age band (never below zero).
     * Adults and children from the policy's "adult from" age pay the nightly rate.
     */
    public function guestNightPrice(float $nightPrice, ?int $childAge, ?ChildPolicy $policy, bool $discountAllowed, ?int $childPosition = null): float
    {
        if ($childAge === null || $policy === null || $childAge >= $policy->adult_from_age || ! $discountAllowed) {
            return $nightPrice;
        }

        return $policy->bandForAge($childAge, $childPosition)?->applyTo($nightPrice) ?? $nightPrice;
    }

    /**
     * Room total for an occupancy over the given nights (per room: nightly price; per person: sum of guests),
     * extra beds and cots included.
     *
     * @param  list<array{price: float}>  $nights
     * @param  list<int>  $childAges
     */
    public function stayTotal(Room $room, array $nights, int $adults, array $childAges, int $extraBeds = 0, int $cots = 0): float
    {
        $policy = $room->childPolicy ?? $room->building?->childPolicy;
        $total = 0.0;

        foreach ($nights as $night) {
            $total += $room->pricing_mode === RoomPricingMode::PerPerson
                ? $this->perPersonNight($night['price'], $adults, $childAges, $policy)
                : $night['price'];
        }

        if ($room->pricing_mode === RoomPricingMode::PerRoom && $nights !== []) {
            foreach ($this->perRoomChildSupplements($room, $total / count($nights), $childAges, $policy) as $supplement) {
                $total += $supplement['price'] * $supplement['quantity'] * count($nights);
            }
        }

        $total += count($nights) * ($extraBeds * (float) $this->prices->toBase($room, $room->extra_bed_price) + $cots * (float) $this->prices->toBase($room, $room->cot_price));

        return round($total, 2);
    }

    /**
     * Children in a per-room priced room pay by the children policy: each age range's rule applies to one adult's
     * share of the nightly room price (room price / max adults), a fixed price per night is charged as is. Free ranges,
     * ages without a range and children from the "adult from" age add nothing (the room price covers them).
     *
     * @param  list<int>  $childAges
     * @return list<array{label: string, price: float, quantity: int, ages: list<int>, child_age_band_id: int}> per night
     */
    private function perRoomChildSupplements(Room $room, float $averageNight, array $childAges, ?ChildPolicy $policy): array
    {
        if ($policy === null || $childAges === []) {
            return [];
        }

        $share = $averageNight / max(1, $room->max_adults);
        $supplements = [];
        $discounted = 0;
        $positions = $policy->positionsFor($childAges);

        foreach ($childAges as $index => $age) {
            $band = $age < $policy->adult_from_age ? $policy->bandForAge($age, $positions[$index] ?? null) : null;

            if ($band === null) {
                continue;
            }

            $allowed = $policy->max_discounted_children === null || $discounted < $policy->max_discounted_children;
            $price = $allowed ? $band->applyTo($share) : round($share, 2);
            $discounted += $allowed ? 1 : 0;

            if ($price <= 0) {
                continue;
            }

            $key = $band->key().'-'.$price;
            $supplements[$key] ??= ['label' => __('pricing.child_years', ['from' => $band->min_age, 'to' => $band->max_age]), 'price' => $price, 'quantity' => 0, 'ages' => [], 'child_age_band_id' => $band->id];
            $supplements[$key]['quantity']++;
            $supplements[$key]['ages'][] = $age;
        }

        return array_values($supplements);
    }

    /**
     * @return array{lines: list<QuoteLineData>, seasons: list<string>, summary: array<string, mixed>}
     */
    /**
     * @param  int  $unit  how many units of this room the request has taken so far, this one included
     */
    private function priceRoom(Room $room, RoomAllocationData $allocation, int $index, RoomQuoteRequestData $request, int $unit = 1): array
    {
        $policy = $room->childPolicy ?? $room->building->childPolicy;
        $label = $this->roomLabel($room, $index, $request);
        $nights = $this->nightlyPrices($room, $request->checkIn, $request->checkOut, $this->nationalityGroup?->id, $request->ignoreBookingId);
        $lines = [];
        $seasons = [];
        $guestTotals = [];
        $roomTotal = 0.0;
        $roomMeta = ['room_id' => $room->id, 'room_index' => $index];

        foreach ($nights as $night) {
            if ($night['free'] < $unit) {
                $this->addError('check_in', __('allocation.not_available_on', [
                    'room' => $request->multiRoom ? $this->subject($index, $request) : __('allocation.this_room'),
                    'date' => $night['date']->format('j M Y'),
                ]));
            }

            if ($night['season'] !== null) {
                $seasons[] = $night['season'];
            }

            $unitPrice = $room->pricing_mode === RoomPricingMode::PerPerson
                ? $this->perPersonNight($night['price'], $allocation->adults, $allocation->childAges, $policy)
                : $night['price'];
            $roomTotal += round($unitPrice, 2);

            if ($room->pricing_mode === RoomPricingMode::PerPerson) {
                $this->addGuestNight($guestTotals, $night['price'], $allocation, $policy);
            }

            $lines[] = $this->line(
                QuoteLineData::TYPE_NIGHT,
                ($request->multiRoom ? $label.' · ' : '').$night['date']->locale(app()->getLocale())->translatedFormat('D j M Y').($night['season'] !== null ? ' · '.$night['season'] : ''),
                1,
                $unitPrice,
                [
                    ...$roomMeta,
                    'date' => $night['date']->toDateString(),
                    'season' => $night['season'],
                    'price_per_night' => $night['price'],
                    'price_source' => $night['source'],
                ],
            );
        }

        $count = count($nights);
        $extras = 0.0;

        if ($room->pricing_mode === RoomPricingMode::PerRoom && $count > 0) {
            foreach ($this->perRoomChildSupplements($room, $roomTotal / $count, $allocation->childAges, $policy) as $supplement) {
                $lines[] = $this->line(QuoteLineData::TYPE_CHILD, ($request->multiRoom ? $label.' · ' : '').$supplement['label'], $supplement['quantity'] * $count, $supplement['price'], [
                    ...$roomMeta, 'child_age_band_id' => $supplement['child_age_band_id'], 'ages' => $supplement['ages'], 'nights' => $count,
                ]);
                $extras += round($supplement['price'] * $supplement['quantity'] * $count, 2);
            }
        }

        if ($allocation->extraBeds > 0) {
            $extraBedPrice = (float) $this->prices->toBase($room, $room->extra_bed_price);
            $lines[] = $this->line(QuoteLineData::TYPE_EXTRA_BED, ($request->multiRoom ? $label.' · ' : '').__('pricing.extra_bed'), $allocation->extraBeds * $count, $extraBedPrice, [...$roomMeta, 'beds' => $allocation->extraBeds, 'nights' => $count]);
            $extras += round($extraBedPrice * $allocation->extraBeds * $count, 2);
        }

        if ($allocation->cots > 0) {
            $cotPrice = (float) $this->prices->toBase($room, $room->cot_price);
            $lines[] = $this->line(QuoteLineData::TYPE_COT, ($request->multiRoom ? $label.' · ' : '').__('pricing.cot'), $allocation->cots * $count, $cotPrice, [...$roomMeta, 'cots' => $allocation->cots, 'nights' => $count]);
            $extras += round($cotPrice * $allocation->cots * $count, 2);
        }

        $plan = $this->mealPlan($room, $allocation, $index, $request);

        if ($plan !== null && $count > 0) {
            $planName = (string) $plan->mealPlan->name;
            $children = $allocation->children();
            foreach ([[$allocation->adults, $plan->adultSupplement(), 'adults'], [$children, $plan->childSupplement(), 'children']] as [$guests, $price, $kind]) {
                if ($guests > 0 && $price > 0) {
                    $lines[] = $this->line(QuoteLineData::TYPE_MEAL_PLAN, ($request->multiRoom ? $label.' · ' : '').__('pricing.meal_'.$kind, ['name' => $planName]), $guests * $count, $price, [...$roomMeta, 'meal_plan_id' => $plan->meal_plan_id, 'meal_plan_name' => $planName, 'guest_type' => $kind, 'guests' => $guests, 'nights' => $count]);
                    $extras += round($price * $guests * $count, 2);
                }
            }
        }

        return [
            'lines' => $lines,
            'seasons' => $seasons,
            'summary' => [
                'index' => $index,
                'room_id' => $room->id,
                'name' => (string) $room->name,
                'number' => $room->unitNumber(),
                'room_type' => $room->room_type->value,
                'pricing_mode' => $room->pricing_mode->value,
                'adults' => $allocation->adults,
                'children_ages' => $allocation->childAges,
                'extra_beds' => $allocation->extraBeds,
                'cots' => $allocation->cots,
                'meal_plan' => $plan === null ? null : ['id' => $plan->meal_plan_id, 'code' => $plan->mealPlan->code, 'name' => (string) $plan->mealPlan->name],
                'nights' => $count,
                'room_total' => round($roomTotal, 2),
                'extras_total' => round($extras, 2),
                'total' => round($roomTotal + $extras, 2),
                'guests' => $room->pricing_mode === RoomPricingMode::PerPerson ? array_values($guestTotals) : [],
            ],
        ];
    }

    /**
     * The meal plan of the room: the one asked for, else the room's default (included) plan; null when the room offers
     * none. A plan the room does not offer is an error of that room.
     */
    private function mealPlan(Room $room, RoomAllocationData $allocation, int $index, RoomQuoteRequestData $request): ?RoomMealPlan
    {
        $plans = $room->mealPlans;

        if ($allocation->mealPlanId === null) {
            return $plans->firstWhere('is_default', true) ?? $plans->first();
        }

        $plan = $plans->firstWhere('meal_plan_id', $allocation->mealPlanId);

        if ($plan === null) {
            $this->addError($request->multiRoom ? "rooms.{$index}.meal_plan_id" : 'meal_plan_id', __('allocation.meal_plan_unavailable'));
        }

        return $plan;
    }

    /**
     * Per-person breakdown of a room (each guest's stay price and discount, SRS 7.4).
     *
     * @param  array<string, array{type: string, age: int|null, total: float, discount: float}>  $guestTotals
     */
    private function addGuestNight(array &$guestTotals, float $nightPrice, RoomAllocationData $allocation, ?ChildPolicy $policy): void
    {
        for ($adult = 0; $adult < $allocation->adults; $adult++) {
            $guestTotals["adult-{$adult}"] ??= ['type' => 'adult', 'age' => null, 'total' => 0.0, 'discount' => 0.0];
            $guestTotals["adult-{$adult}"]['total'] = round($guestTotals["adult-{$adult}"]['total'] + $nightPrice, 2);
        }

        $discounted = 0;
        $childNumbers = $policy?->positionsFor($allocation->childAges) ?? [];

        foreach ($allocation->childAges as $position => $age) {
            $allowed = $policy?->max_discounted_children === null || $discounted < $policy->max_discounted_children;
            $price = $this->guestNightPrice($nightPrice, $age, $policy, $allowed, $childNumbers[$position] ?? null);

            if ($price < $nightPrice) {
                $discounted++;
            }

            $guestTotals["child-{$position}"] ??= ['type' => 'child', 'age' => $age, 'total' => 0.0, 'discount' => 0.0];
            $guestTotals["child-{$position}"]['total'] = round($guestTotals["child-{$position}"]['total'] + $price, 2);
            $guestTotals["child-{$position}"]['discount'] = round($guestTotals["child-{$position}"]['discount'] + $nightPrice - $price, 2);
        }
    }

    private function validateDates(RoomQuoteRequestData $request, int $nights): void
    {
        if ($nights < 1) {
            $this->addError('check_out', __('allocation.check_out_after'));
        }

        if ($request->checkIn->lt(CarbonImmutable::today())) {
            $this->addError('check_in', __('allocation.check_in_past'));
        }

        if ($request->children > 0 && count($request->childAges) !== $request->children) {
            $this->addError('child_ages', __('allocation.child_ages'));
        }
    }

    /**
     * Whole-request allocation rules (SRS 7.2): exclusive rooms, same building, every guest in exactly one room.
     *
     * @param  Collection<int, Room>  $rooms
     */
    private function validateParty(Collection $rooms, RoomQuoteRequestData $request): void
    {
        if (! $request->multiRoom) {
            return;
        }

        if ($this->partnerQuote) {
            $this->limitPartnerRooms(count($request->rooms), 'rooms');
        } elseif (count($request->rooms) > self::MAX_ROOMS) {
            $this->addError('rooms', __('allocation.too_many_rooms', ['max' => self::MAX_ROOMS]));
        }

        $seen = [];

        foreach ($request->rooms as $index => $allocation) {
            $seen[$allocation->roomId] = ($seen[$allocation->roomId] ?? 0) + 1;

            if ($seen[$allocation->roomId] > ($rooms->get($allocation->roomId)->units ?? 1)) {
                $this->addError("rooms.{$index}.room_id", __('allocation.shared_room', ['room' => $this->subject($index, $request)]));
            }
        }

        $buildings = $rooms->only($request->roomIds())->pluck('building_id')->unique();

        if ($buildings->count() > 1) {
            $this->addError('rooms', __('allocation.same_building'));
        }

        if (! $request->partyGiven) {
            return;
        }

        $allocatedAdults = array_sum(array_map(fn (RoomAllocationData $room): int => $room->adults, $request->rooms));
        $allocatedAges = array_merge([], ...array_map(fn (RoomAllocationData $room): array => $room->childAges, $request->rooms));
        $party = $request->adults + $request->children;
        $capacity = array_sum(array_map(
            fn (RoomAllocationData $allocation): int => $rooms->get($allocation->roomId)?->capacityWith($allocation->extraBeds) ?? 0,
            $request->rooms,
        ));

        $sameAges = (function (array $a, array $b): bool {
            sort($a);
            sort($b);

            return $a === $b;
        })($allocatedAges, array_slice($request->childAges, 0, $request->children));

        if ($capacity < $party) {
            $this->addError('rooms', __('allocation.cannot_fit', ['count' => $party]));
        } elseif ($allocatedAdults !== $request->adults || ! $sameAges) {
            $this->addError('rooms', __('allocation.every_guest'));
        }
    }

    /**
     * Rules of one room (SRS 7.2, 7.3): stay length, capacity, no child without an adult, no empty room,
     * children policy, extra bed and cot limits.
     */
    private function validateRoom(Room $room, RoomAllocationData $allocation, int $index, RoomQuoteRequestData $request, int $nights): void
    {
        $prefix = $request->multiRoom ? "rooms.{$index}." : '';
        $subject = $request->multiRoom ? $this->subject($index, $request) : __('allocation.this_room');
        $short = $request->multiRoom ? $subject : __('allocation.room');
        $childrenKey = $request->multiRoom ? $prefix.'children_ages' : 'children';
        $policy = $room->childPolicy ?? $room->building->childPolicy;

        if ($nights >= 1 && $nights < $room->min_nights) {
            $this->addError('check_out', __('allocation.min_stay', ['room' => $subject, 'nights' => $room->min_nights]));
        } elseif ($room->max_nights !== null && $nights > $room->max_nights) {
            $this->addError('check_out', __('allocation.max_stay', ['room' => $subject, 'nights' => $room->max_nights]));
        }

        if ($allocation->guests() === 0) {
            $this->addError($prefix.'adults', __('allocation.empty_room', ['room' => $subject]));

            return;
        }

        if ($allocation->adults < 1) {
            $this->addError($prefix.'adults', __('allocation.child_without_adult'));
        }

        if ($allocation->adults > $room->max_adults) {
            $this->addError($prefix.'adults', __('allocation.max_adults', ['room' => $subject, 'max' => $room->max_adults]));
        }

        if ($allocation->children() > $room->max_children) {
            $this->addError($childrenKey, __('allocation.max_children', ['room' => $subject, 'max' => $room->max_children]));
        }

        if ($allocation->guests() > $room->capacityWith($allocation->extraBeds)) {
            $this->addError($prefix.'adults', __('allocation.capacity', ['room' => $short, 'max' => $room->capacityWith($allocation->extraBeds)]));
        }

        if ($allocation->children() > 0 && $policy !== null) {
            if (! $policy->children_allowed) {
                $this->addError($childrenKey, __('allocation.children_not_accepted', ['room' => $subject]));
            } elseif ($policy->min_child_age !== null && min($allocation->childAges) < $policy->min_child_age) {
                $this->addError($childrenKey, __('allocation.min_child_age', ['room' => $subject, 'age' => $policy->min_child_age]));
            }
        }

        if ($allocation->extraBeds > $room->max_extra_beds) {
            $this->addError($prefix.'extra_beds', __('allocation.max_extra_beds', ['room' => $subject, 'max' => $room->max_extra_beds]));
        }

        if ($allocation->cots > $room->max_cots) {
            $this->addError($prefix.'cots', __('allocation.max_cots', ['room' => $subject, 'max' => $room->max_cots]));
        }
    }

    private function subject(int $index, RoomQuoteRequestData $request): string
    {
        return $request->multiRoom ? __('allocation.room_number', ['number' => $index + 1]) : __('allocation.this_room');
    }

    private function roomLabel(Room $room, int $index, RoomQuoteRequestData $request): string
    {
        return $request->multiRoom ? __('pricing.room', ['number' => $index + 1, 'name' => $room->name]) : (string) $room->name;
    }

    /**
     * Night price for a per-person room: adults at the nightly rate, children by age band.
     *
     * @param  list<int>  $childAges
     */
    private function perPersonNight(float $nightPrice, int $adults, array $childAges, ?ChildPolicy $policy): float
    {
        $total = $nightPrice * $adults;
        $discounted = 0;
        $positions = $policy?->positionsFor($childAges) ?? [];

        foreach ($childAges as $index => $age) {
            $allowed = $policy?->max_discounted_children === null || $discounted < $policy->max_discounted_children;
            $price = $this->guestNightPrice($nightPrice, $age, $policy, $allowed, $positions[$index] ?? null);

            if ($price < $nightPrice) {
                $discounted++;
            }

            $total += $price;
        }

        return round($total, 2);
    }
}
