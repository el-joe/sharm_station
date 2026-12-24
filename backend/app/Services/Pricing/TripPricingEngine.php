<?php

namespace App\Services\Pricing;

use App\DTOs\Pricing\QuoteLineData;
use App\DTOs\Pricing\QuoteRequestData;
use App\DTOs\Pricing\QuoteResultData;
use App\DTOs\Pricing\ResolvedPriceData;
use App\DTOs\Pricing\UnitSelectionData;
use App\Enums\BookingType;
use App\Enums\PricingMode;
use App\Models\ChildAgeBand;
use App\Models\Trip;
use App\Models\TripPrivateTier;
use App\Models\TripUnitOption;
use App\Repositories\Contracts\RoomRepositoryInterface;
use App\Services\AvailabilityService;
use App\Services\CurrencyService;
use App\Services\NationalityService;

/**
 * Server-side price calculation for trips and Nile trips (SRS 3.4.1, 3.5, 3.8, 3.9, 8, 10.1):
 * customer prices from the nationality/season matrix, partner prices = customer − commission %.
 */
class TripPricingEngine
{
    use BuildsQuotes, PricesRoomOptions;

    public function __construct(
        private readonly PriceResolver $prices,
        private readonly AvailabilityService $availability,
        private readonly CommissionResolver $commissions,
        private readonly NationalityService $nationalities,
        private readonly CurrencyService $currencies,
        private readonly RoomPricingEngine $roomPricing,
        private readonly RoomRepositoryInterface $rooms,
    ) {}

    public function quote(Trip $trip, QuoteRequestData $request): QuoteResultData
    {
        $trip->loadMissing(['unitOptions', 'privateTiers', 'availabilityRules', 'childPolicy.bands', 'addons', 'seasonPrices', 'productPrices', 'roomOptions.seasonPrices', 'roomOptions.productPrices']);

        $this->beginQuote($request->partner, $trip->type->commissionCategory(), $request->nationalityGroupId, $request->nationalityCode);
        $persons = $request->persons();

        $this->validateParty($trip, $request);
        $this->checkPartnerRelease($trip->release_hours, $request->travelDate, 'travel_date');

        $availabilityError = $this->availability->check($trip, $request->bookingType, $request->travelDate);

        if ($availabilityError !== null) {
            $this->addError($trip->supportsBookingType($request->bookingType) ? 'travel_date' : 'booking_type', $availabilityError);
        }

        $prices = $this->prices->resolve($trip, $this->nationalityGroup?->id, $request->travelDate);

        $lines = $trip->pricing_mode === PricingMode::PerUnit
            ? $this->unitLines($trip, $request, $prices)
            : $this->personLines($trip, $request, $prices);

        $unitCount = array_sum(array_map(fn (QuoteLineData $line): int => $line->quantity, array_filter($lines, fn (QuoteLineData $line): bool => $line->type === QuoteLineData::TYPE_UNIT)));

        $lines = [...$lines, ...$this->productAddonLines($trip->addons, $request, $persons, $unitCount)];
        $stay = [0 => ['start' => $request->travelDate, 'nights' => (int) $trip->nights, 'label' => null, 'destination_id' => $trip->destination_id]];
        // Hand-made rooms of multi-day trips are no longer sold, but bookings made with them can still be changed.
        $optionStay = $trip->offersCabins() || ($request->ignoreBookingId !== null && $trip->offersHotels()) ? $stay : [];
        $lines = [
            ...$lines,
            ...$this->roomOptionLines($trip->roomOptions, $request, $optionStay, $trip->childPolicy, 'trip'),
            ...$this->hotelRoomLines($request, $trip->offersHotels() ? $stay : [], 'trip'),
        ];

        return $this->buildResult(
            serviceType: $trip->type->serviceType(),
            lines: $lines,
            seasonName: $prices->seasonName(),
            depositPercent: (float) $trip->deposit_percent,
            currency: $request->currency,
            context: [
                'trip_id' => $trip->id,
                'pricing_mode' => $trip->pricing_mode->value,
                'booking_type' => $request->bookingType->value,
                'travel_date' => $request->travelDate->toDateString(),
                'adults' => $request->adults,
                'children' => $request->children,
                'persons' => $persons,
            ],
        );
    }

    private function validateParty(Trip $trip, QuoteRequestData $request): void
    {
        $persons = $request->persons();

        if ($request->adults < 1) {
            $this->addError('adults', 'At least one adult must travel.');
        }

        if ($request->children > 0 && count($request->childAges) !== $request->children) {
            $this->addError('child_ages', 'Enter the age of every child.');
        }

        if ($request->children > 0 && $trip->childPolicy !== null && ! $trip->childPolicy->children_allowed) {
            $this->addError('children', 'Children cannot take part in this trip.');
        }

        if ($persons < $trip->min_persons) {
            $this->addError('adults', "This trip needs at least {$trip->min_persons} persons per booking.");
        }

        if ($trip->max_persons !== null && $persons > $trip->max_persons) {
            $this->addError('adults', "This trip allows at most {$trip->max_persons} persons per booking.");
        }
    }

    /**
     * Per-person pricing: the private price of the party size, else the standard adult/child price; children discounted by age band.
     *
     * @return list<QuoteLineData>
     */
    private function personLines(Trip $trip, QuoteRequestData $request, ResolvedPriceData $prices): array
    {
        $persons = $request->persons();

        $tier = $request->bookingType === BookingType::Private
            ? $trip->privateTiers->first(fn (TripPrivateTier $tier): bool => $tier->covers($persons))
            : null;

        if ($tier === null && $request->bookingType === BookingType::Private && ! $trip->hasStandardPrice()) {
            $this->addError('adults', "No private price is available for a party of {$persons}.");

            return [];
        }

        if ($tier !== null) {
            $field = "tier_prices.{$tier->id}";
            $adultPrice = (float) $prices->price($field);
            $childPrice = $adultPrice;
            $adultLabel = __('pricing.private_party', ['size' => $tier->label()]);
        } else {
            $field = 'adult_price';
            $adultPrice = $prices->adult();

            if ($adultPrice === null) {
                $this->addError('booking_type', $request->bookingType === BookingType::Private ? 'No price is set for this trip.' : 'No group price is set for this trip.');

                return [];
            }

            $childPrice = $prices->child() ?? $adultPrice;
            $adultLabel = __('pricing.adult');
        }

        $policy = $trip->childPolicy;
        $adultQuantity = $request->adults;
        $childGroups = [];
        $discountedChildren = 0;

        $partyAges = array_slice($request->childAges, 0, $request->children);
        $positions = $policy?->positionsFor($partyAges) ?? [];

        foreach ($partyAges as $index => $age) {
            if ($policy !== null && $age >= $policy->adult_from_age) {
                $adultQuantity++;

                continue;
            }

            $band = $policy?->bandForAge($age, $positions[$index] ?? null);
            $discountAllowed = $policy?->max_discounted_children === null || $discountedChildren < $policy->max_discounted_children;

            if ($band instanceof ChildAgeBand && $discountAllowed) {
                $discountedChildren++;
                $key = 'band-'.$band->id;
                $tierChildPrice = $tier?->childPriceFor($band);
                $childGroups[$key] ??= [
                    'label' => $tierChildPrice !== null ? __('pricing.child_years', ['from' => $band->min_age, 'to' => $band->max_age]) : __('pricing.child_of', ['range' => $band->label()]),
                    'price' => $tierChildPrice !== null ? (float) $this->prices->toBase($trip, $tierChildPrice) : $band->applyTo($adultPrice),
                    'quantity' => 0,
                    'meta' => ['child_age_band_id' => $band->id, 'age' => $age, 'ages' => []],
                ];
                $childGroups[$key]['quantity']++;
                $childGroups[$key]['meta']['ages'][] = $age;

                continue;
            }

            $childGroups['child'] ??= ['label' => __('pricing.child'), 'price' => $childPrice, 'quantity' => 0, 'meta' => ['age' => $age, 'ages' => []]];
            $childGroups['child']['quantity']++;
            $childGroups['child']['meta']['ages'][] = $age;
        }

        if ($request->children > 0 && $request->childAges === []) {
            $childGroups['child'] = ['label' => __('pricing.child'), 'price' => $childPrice, 'quantity' => $request->children, 'meta' => []];
        }

        $lines = [];

        if ($adultQuantity > 0) {
            $lines[] = $this->line(QuoteLineData::TYPE_ADULT, $adultLabel, $adultQuantity, $adultPrice, [
                'private_tier_id' => $tier?->id,
                'price_source' => $prices->source($field)?->value,
            ]);
        }

        foreach ($childGroups as $group) {
            $lines[] = $this->line(QuoteLineData::TYPE_CHILD, $group['label'], $group['quantity'], $group['price'], $group['meta']);
        }

        return $lines;
    }

    /**
     * Per-unit pricing: each selected unit option x quantity, with seat and adult-per-unit checks.
     *
     * @return list<QuoteLineData>
     */
    private function unitLines(Trip $trip, QuoteRequestData $request, ResolvedPriceData $prices): array
    {
        if ($request->units === []) {
            $this->addError('units', 'Choose at least one unit.');

            return [];
        }

        $persons = $request->persons();
        $lines = [];
        $seats = 0;
        $units = 0;
        $childrenAllowed = false;

        foreach ($this->mergedUnits($request->units) as $selection) {
            /** @var TripUnitOption|null $option */
            $option = $trip->unitOptions->firstWhere('id', $selection->unitOptionId);

            if ($option === null) {
                $this->addError('units', "Unit option #{$selection->unitOptionId} is not available for this trip.");

                continue;
            }

            if ($selection->quantity < 1) {
                continue;
            }

            if ($selection->quantity > $option->max_quantity) {
                $this->addError('units', "You can book at most {$option->max_quantity} × {$option->name}.");
            }

            $seats += $option->seats * $selection->quantity;
            $units += $selection->quantity;
            $childrenAllowed = $childrenAllowed || $option->children_allowed;

            $lines[] = $this->line(QuoteLineData::TYPE_UNIT, (string) $option->name, $selection->quantity, (float) $prices->unit($option->id), [
                'unit_option_id' => $option->id,
                'seats' => $option->seats,
                'price_source' => $prices->source("unit_prices.{$option->id}")?->value,
            ]);
        }

        if ($units === 0) {
            $this->addError('units', 'Choose at least one unit.');

            return $lines;
        }

        if ($seats < $persons) {
            $this->addError('units', __('pricing.seats_short', ['seats' => trans_choice('pricing.seats', $seats, ['count' => $seats]), 'persons' => trans_choice('pricing.travellers', $persons, ['count' => $persons])]));
        }

        if ($units > $persons) {
            $this->addError('units', "Every unit needs at least one traveller: {$units} units for {$persons} travellers.");
        } elseif ($request->adults < $units) {
            $this->addError('units', "Every unit needs at least one adult: {$units} units but only {$request->adults} adults.");
        }

        if ($request->children > 0 && ! $childrenAllowed) {
            $this->addError('children', 'Children are not allowed on the selected units.');
        }

        return $lines;
    }

    /**
     * One selection per unit option: repeated options are summed, so the maximum quantity cannot be
     * bypassed by sending the same option twice.
     *
     * @param  list<UnitSelectionData>  $units
     * @return list<UnitSelectionData>
     */
    private function mergedUnits(array $units): array
    {
        $merged = [];

        foreach ($units as $selection) {
            $quantity = ($merged[$selection->unitOptionId]->quantity ?? 0) + $selection->quantity;
            $merged[$selection->unitOptionId] = new UnitSelectionData($selection->unitOptionId, $quantity);
        }

        return array_values($merged);
    }
}
