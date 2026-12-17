<?php

namespace App\Services\Pricing;

use App\DTOs\Pricing\QuoteLineData;
use App\DTOs\Pricing\QuoteRequestData;
use App\DTOs\Pricing\QuoteResultData;
use App\Enums\BookingType;
use App\Enums\CommissionCategory;
use App\Enums\PackagePriceMode;
use App\Enums\PricingMode;
use App\Enums\ServiceType;
use App\Models\ChildAgeBand;
use App\Models\ChildPolicy;
use App\Models\Package;
use App\Models\PackageIncludedTransfer;
use App\Models\PackageStage;
use App\Models\PackageStageTrip;
use App\Models\Trip;
use App\Models\TripPrivateTier;
use App\Models\TripUnitOption;
use App\Repositories\Contracts\RoomRepositoryInterface;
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
        private readonly RoomRepositoryInterface $rooms,
    ) {}

    public function quote(Package $package, QuoteRequestData $request): QuoteResultData
    {
        $package->loadMissing([
            'stages.destination', 'stages.stageTrips.trip.privateTiers', 'stages.stageTrips.trip.unitOptions',
            'stages.stageTrips.trip.seasonPrices', 'stages.stageTrips.trip.productPrices', 'includedTransfers', 'childPolicy.bands',
            'addons', 'seasonPrices', 'productPrices',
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
        $lines = [...$lines, ...$this->hotelRoomLines($request, $this->stageStays($package, $request->travelDate), 'package')];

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
     * Stay of every stage with nights (stage position => first night, nights), for its hotel rooms.
     *
     * @return array<int, array{start: CarbonImmutable, nights: int, label: string, destination_id: int|null}>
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
                'destination_id' => $stage->destination_id,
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
