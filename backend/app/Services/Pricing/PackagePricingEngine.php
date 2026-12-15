<?php

namespace App\Services\Pricing;

use App\DTOs\Pricing\QuoteLineData;
use App\DTOs\Pricing\QuoteRequestData;
use App\DTOs\Pricing\QuoteResultData;
use App\DTOs\Pricing\RoomOptionSelectionData;
use App\Enums\BookingType;
use App\Enums\CommissionCategory;
use App\Enums\PackagePriceMode;
use App\Enums\PricingMode;
use App\Enums\RoomPricePeriod;
use App\Enums\ServiceType;
use App\Models\ChildAgeBand;
use App\Models\ChildPolicy;
use App\Models\Package;
use App\Models\PackageIncludedTransfer;
use App\Models\PackageStage;
use App\Models\PackageStageRoom;
use App\Models\PackageStageTrip;
use App\Models\Trip;
use App\Models\TripPrivateTier;
use App\Models\TripUnitOption;
use App\Services\CurrencyService;
use App\Services\NationalityService;
use Carbon\CarbonImmutable;

/**
 * Package pricing (SRS 4.2): booked per person, private or group, with a fixed price (season by travel date)
 * or a price computed from the linked trips (each trip priced on the date its day falls on) minus a manual discount.
 * Transfers are always included and never charged.
 */
class PackagePricingEngine
{
    use BuildsQuotes, PricesRoomOptions;

    public function __construct(
        private readonly PriceResolver $prices,
        private readonly CommissionResolver $commissions,
        private readonly NationalityService $nationalities,
        private readonly CurrencyService $currencies,
        private readonly RoomPricingEngine $roomPricing,
    ) {}

    public function quote(Package $package, QuoteRequestData $request): QuoteResultData
    {
        $package->loadMissing([
            'stages.destination', 'stages.stageTrips.trip.privateTiers', 'stages.stageTrips.trip.unitOptions',
            'stages.stageTrips.trip.seasonPrices', 'stages.stageTrips.trip.productPrices', 'includedTransfers', 'childPolicy.bands',
            'addons', 'seasonPrices', 'productPrices',
            'stages.stageRooms.room' => fn ($query) => $query->with(['building.childPolicy.bands', 'childPolicy.bands', 'seasonPrices', 'productPrices']),
        ]);

        $this->beginQuote($request->partner, CommissionCategory::Packages, $request->nationalityGroupId, $request->nationalityCode);
        $persons = $request->persons();

        $this->validateRequest($package, $request);

        $seasonName = null;

        if ($package->price_mode === PackagePriceMode::Computed) {
            [$adultPrice, $childPrice] = $this->computedPrices($package, $request);
            $adultLabel = $request->bookingType === BookingType::Private ? __('pricing.adult_private') : __('pricing.adult');
        } else {
            $prices = $this->prices->resolve($package, $this->nationalityGroup?->id, $request->travelDate);
            $seasonName = $prices->seasonName();
            $adultPrice = $prices->adult();
            $childPrice = $prices->child() ?? $adultPrice;
            $adultLabel = __('pricing.adult');
        }

        $lines = [];

        if ($adultPrice === null) {
            $this->addError('booking_type', 'No price is set for this package.');
        } else {
            $lines = $this->personLines($request, $adultPrice, (float) $childPrice, $adultLabel, $package->childPolicy);
        }

        $lines = [...$lines, ...$this->productAddonLines($package->addons, $request, $persons, 0, 'package')];
        $lines = [...$lines, ...$this->stageRoomLines($package, $request)];

        return $this->buildResult(
            serviceType: ServiceType::Package,
            lines: $lines,
            seasonName: $seasonName,
            depositPercent: (float) $package->deposit_percent,
            currency: $request->currency,
            context: [
                'package_id' => $package->id,
                'pricing_mode' => PricingMode::PerPerson->value,
                'price_mode' => $package->price_mode->value,
                'booking_type' => $request->bookingType->value,
                'travel_date' => $request->travelDate->toDateString(),
                'end_date' => $request->travelDate->addDays(max(1, $package->days) - 1)->toDateString(),
                'adults' => $request->adults,
                'children' => $request->children,
                'persons' => $persons,
                'transfers_included' => true,
                'included_transfers' => $this->includedTransfers($package, $request->travelDate),
            ],
        );
    }

    /**
     * Included-transfer tasks for a departure date (no price).
     *
     * @return list<array{day_number: int, date: string, time: string|null, from: string, to: string, vehicle_type: string|null}>
     */
    public function includedTransfers(Package $package, CarbonImmutable $travelDate): array
    {
        return $package->includedTransfers->map(fn (PackageIncludedTransfer $transfer): array => [
            'day_number' => $transfer->day_number,
            'date' => $travelDate->addDays(max(1, $transfer->day_number) - 1)->toDateString(),
            'time' => $transfer->time ? substr((string) $transfer->time, 0, 5) : null,
            'from' => $transfer->from_place,
            'to' => $transfer->to_place,
            'vehicle_type' => $transfer->vehicle_type?->value,
        ])->values()->all();
    }

    /**
     * Hotel rooms of the package stages, from the accommodation catalogue: every night priced like a stay (date
     * override, else the room's nationality/season matrix), the building's taxes added, free units checked on every
     * night and the allocation rules of SRS 7.2 applied per stage. Not commissionable (accommodation, CR-11).
     *
     * @return list<QuoteLineData>
     */
    private function stageRoomLines(Package $package, QuoteRequestData $request): array
    {
        if ($request->roomOptions === []) {
            return [];
        }

        $offers = $package->stageRoomOffers()->keyBy('id');
        $stays = $this->stageStays($package, $request->travelDate);
        $lines = [];
        $byStage = [];
        $unitsAsked = [];

        foreach ($request->roomOptions as $index => $selection) {
            /** @var PackageStageRoom|null $offer */
            $offer = $offers->get($selection->roomOptionId);
            $position = (int) $offer?->stage->position;
            $field = "room_options.{$index}.room_option_id";

            if ($offer === null || ! isset($stays[$position])) {
                $this->addError($field, __('allocation.option_unavailable', ['id' => $selection->roomOptionId, 'product' => 'package']));

                continue;
            }

            $room = $offer->room;
            $stay = $stays[$position];
            $key = $position.':'.$room->id;
            $unitsAsked[$key] = ($unitsAsked[$key] ?? 0) + 1;
            $this->validateOccupancy($room->max_adults, $room->max_children, $room->max_total, $selection, $index);

            if ($stay['nights'] < $room->min_nights) {
                $this->addError($field, __('allocation.min_stay', ['room' => $offer->label(), 'nights' => $room->min_nights]));
            }

            $nights = $this->roomPricing->nightlyPrices($room, $stay['start'], $stay['start']->addDays($stay['nights']), $this->nationalityGroup?->id, $request->ignoreBookingId);

            if (array_filter($nights, fn (array $night): bool => $night['free'] < $unitsAsked[$key]) !== []) {
                $this->addError($field, $offer->label().': '.__('allocation.room_unavailable'));
            }

            $byStage[$position][] = [$room->max_total, $selection];
            $lines[] = $this->stageRoomLine($offer, $selection, $stay, $nights);
        }

        foreach ($byStage as $position => $selected) {
            $this->validateStageAllocation($request, $selected, $position);
            $this->limitPartnerRooms(count($selected), 'room_options');
        }

        return $lines;
    }

    /**
     * @param  array{start: CarbonImmutable, nights: int, label: string|null}  $stay
     * @param  list<array{date: CarbonImmutable, price: float, source: string|null}>  $nights
     */
    private function stageRoomLine(PackageStageRoom $offer, RoomOptionSelectionData $selection, array $stay, array $nights): QuoteLineData
    {
        $room = $offer->room;
        $building = $room->building;
        $total = $this->roomPricing->stayTotal($room, $nights, $selection->adults, $selection->childAges);

        if (! $building->taxes_included && $building->tax_per_night !== null) {
            $total += $stay['nights'] * (float) $this->prices->toBase($room, $building->tax_per_night);
        }

        $occupants = $selection->adults.' ad.'.($selection->childAges !== [] ? ' + '.count($selection->childAges).' ch.' : '');

        return $this->line(QuoteLineData::TYPE_ROOM, $offer->label().' · '.$stay['label'].' ('.$occupants.')', 1, round($total, 2), [
            'room_id' => $room->id,
            'package_stage_room_id' => $offer->id,
            'stage_position' => (int) $offer->stage->position,
            'unit_type' => 'room',
            'stars' => $building->stars,
            'pricing_mode' => $room->pricing_mode->value,
            'price_period' => RoomPricePeriod::PerNight->value,
            'price' => round((float) ($nights[0]['price'] ?? $this->prices->toBase($room, $room->base_price)), 2),
            'nights' => $stay['nights'],
            'start_date' => $stay['start']->toDateString(),
            'dates' => array_map(fn (array $night): string => $night['date']->toDateString(), $nights),
            'adults' => $selection->adults,
            'children_ages' => $selection->childAges,
            'guests' => [],
            'price_source' => $nights[0]['source'] ?? null,
        ], commissionable: false);
    }

    /**
     * Stay of every stage with nights (stage position => first night, nights), for its hotel rooms.
     *
     * @return array<int, array{start: CarbonImmutable, nights: int, label: string}>
     */
    public function stageStays(Package $package, CarbonImmutable $travelDate): array
    {
        $startDays = $package->stageStartDays();
        $stays = [];

        foreach ($package->stages as $stage) {
            if ((int) $stage->nights < 1) {
                continue;
            }

            $stays[(int) $stage->position] = [
                'start' => $travelDate->addDays($startDays[$stage->id] - 1),
                'nights' => (int) $stage->nights,
                'label' => 'Stage '.$stage->position.($stage->destination !== null ? ' · '.$stage->destination->name : ''),
            ];
        }

        return $stays;
    }

    private function validateRequest(Package $package, QuoteRequestData $request): void
    {
        $persons = $request->persons();

        if (! $package->supportsBookingType($request->bookingType)) {
            $this->addError('booking_type', "{$request->bookingType->label()} bookings are not available for this package.");
        }

        if ($request->travelDate->lt(CarbonImmutable::today()->addDay())) {
            $this->addError('travel_date', 'Choose a departure date from tomorrow onwards.');
        }

        if ($request->adults < 1) {
            $this->addError('adults', 'At least one adult must travel.');
        }

        if ($request->children > 0 && count($request->childAges) !== $request->children) {
            $this->addError('child_ages', 'Enter the age of every child.');
        }

        if ($request->children > 0 && $package->childPolicy !== null && ! $package->childPolicy->children_allowed) {
            $this->addError('children', 'Children cannot take part in this package.');
        }

        if ($persons < $package->min_persons) {
            $this->addError('adults', "This package needs at least {$package->min_persons} persons per booking.");
        }

        if ($package->max_persons !== null && $persons > $package->max_persons) {
            $this->addError('adults', "This package allows at most {$package->max_persons} persons per booking.");
        }
    }

    /**
     * Sum of the linked trips' per-person prices on the date of their day, minus the package discount.
     *
     * @return array{0: float|null, 1: float|null}
     */
    private function computedPrices(Package $package, QuoteRequestData $request): array
    {
        $startDays = $package->stageStartDays();
        $adult = 0.0;
        $child = 0.0;
        $count = 0;

        foreach ($package->stages as $stage) {
            /** @var PackageStage $stage */
            foreach ($stage->stageTrips as $stageTrip) {
                /** @var PackageStageTrip $stageTrip */
                if ($stageTrip->trip === null) {
                    continue;
                }

                $date = $request->travelDate->addDays($startDays[$stage->id] + max(1, $stageTrip->day_number) - 2);
                [$tripAdult, $tripChild] = $this->tripPersonPrices($stageTrip->trip, $request->bookingType, $request->persons(), $date);
                $adult += $tripAdult;
                $child += $tripChild;
                $count++;
            }
        }

        if ($count === 0) {
            return [null, null];
        }

        $factor = 1 - ((float) $package->discount_percent) / 100;

        return [round($adult * $factor, 2), round($child * $factor, 2)];
    }

    /**
     * Per-person adult and child price of one trip on a date (private tier, group price or cheapest seat).
     *
     * @return array{0: float, 1: float}
     */
    private function tripPersonPrices(Trip $trip, BookingType $bookingType, int $persons, CarbonImmutable $date): array
    {
        $prices = $this->prices->resolve($trip, $this->nationalityGroup?->id, $date);

        if ($trip->pricing_mode === PricingMode::PerUnit) {
            $perSeat = $trip->unitOptions
                ->map(fn (TripUnitOption $option): float => (float) $prices->unit($option->id) / max(1, $option->seats))
                ->min();

            return [(float) $perSeat, (float) $perSeat];
        }

        if ($bookingType === BookingType::Private && $trip->private_enabled) {
            $tier = $trip->privateTiers->first(fn (TripPrivateTier $tier): bool => $tier->covers($persons));

            if ($tier !== null) {
                $price = (float) $prices->tier($tier->id);

                return [$price, $price];
            }
        }

        $adult = $prices->adult() ?? (float) $trip->from_price;
        $child = $prices->child() ?? $adult;

        return [$adult, $child];
    }

    /**
     * Adults at the adult price; children by the package's age bands, else the child price.
     *
     * @return list<QuoteLineData>
     */
    private function personLines(QuoteRequestData $request, float $adultPrice, float $childPrice, string $adultLabel, ?ChildPolicy $policy): array
    {
        $adultQuantity = $request->adults;
        $childGroups = [];
        $discounted = 0;

        $partyAges = array_slice($request->childAges, 0, $request->children);
        $positions = $policy?->positionsFor($partyAges) ?? [];

        foreach ($partyAges as $index => $age) {
            if ($policy !== null && $age >= $policy->adult_from_age) {
                $adultQuantity++;

                continue;
            }

            $band = $policy?->bandForAge($age, $positions[$index] ?? null);
            $discountAllowed = $policy?->max_discounted_children === null || $discounted < $policy->max_discounted_children;

            if ($band instanceof ChildAgeBand && $discountAllowed) {
                $discounted++;
                $key = 'band-'.$band->id;
                $childGroups[$key] ??= [
                    'label' => __('pricing.child_of', ['range' => $band->label()]),
                    'price' => $band->applyTo($adultPrice),
                    'quantity' => 0,
                    'meta' => ['child_age_band_id' => $band->id, 'age' => $age, 'ages' => []],
                ];
            } else {
                $key = 'child';
                $childGroups[$key] ??= ['label' => __('pricing.child'), 'price' => $childPrice, 'quantity' => 0, 'meta' => ['age' => $age, 'ages' => []]];
            }

            $childGroups[$key]['quantity']++;
            $childGroups[$key]['meta']['ages'][] = $age;
        }

        $lines = [];

        if ($adultQuantity > 0) {
            $lines[] = $this->line(QuoteLineData::TYPE_ADULT, $adultLabel, $adultQuantity, $adultPrice);
        }

        foreach ($childGroups as $group) {
            $lines[] = $this->line(QuoteLineData::TYPE_CHILD, $group['label'], $group['quantity'], $group['price'], $group['meta']);
        }

        return $lines;
    }
}
