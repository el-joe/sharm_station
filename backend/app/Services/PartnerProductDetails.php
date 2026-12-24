<?php

namespace App\Services;

use App\DTOs\Pricing\CommissionData;
use App\DTOs\Pricing\ResolvedPriceData;
use App\Enums\BookingType;
use App\Enums\PricingMode;
use App\Enums\RoomPricingMode;
use App\Models\Addon;
use App\Models\Amenity;
use App\Models\Building;
use App\Models\ChildAgeBand;
use App\Models\ChildPolicy;
use App\Models\Package;
use App\Models\PackageStage;
use App\Models\Room;
use App\Models\RoomMealPlan;
use App\Models\Trip;
use App\Models\TripCardFeature;
use App\Models\TripPrivateTier;
use App\Models\TripUnitOption;
use App\Services\Pricing\PriceResolver;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;

/**
 * What the partner catalogue and price list show about a product besides its headline price: the facts clients see on
 * the website, and every price of it (party sizes, children by age, units, add-ons, meal plans) at partner price.
 */
class PartnerProductDetails
{
    public function __construct(
        private readonly PriceResolver $prices,
        private readonly CurrencyService $currencies,
    ) {}

    /**
     * @param  Collection<int, covariant Model>  $products  of one service
     */
    public function load(Collection $products): void
    {
        match (true) {
            $products->first() instanceof Trip => $products->loadMissing(['childPolicy.bands', 'addons', 'availabilityRules']),
            $products->first() instanceof Package => $products->loadMissing(['childPolicy.bands', 'addons', 'stages.destination']),
            $products->first() instanceof Room => $products->loadMissing(['childPolicy.bands', 'building.childPolicy.bands', 'mealPlans']),
            default => null,
        };
    }

    /**
     * @return array<string, mixed>
     */
    public function facts(Model $product): array
    {
        $owner = $product instanceof Room ? $product->building : $product;

        return [
            'features' => $product instanceof Trip ? TripCardFeature::present($product->card_features) : [],
            'badge' => $owner instanceof Trip || $owner instanceof Building ? $owner->card_badge?->value : null,
            'duration_hours' => $product instanceof Trip && $product->duration_hours !== null ? (float) $product->duration_hours : null,
            'days' => $product instanceof Trip || $product instanceof Package ? $product->days : null,
            'nights' => $product instanceof Trip || $product instanceof Package ? $product->nights : null,
            'max_persons' => $product instanceof Trip || $product instanceof Package ? $product->max_persons : null,
            'unit_label' => $product instanceof Trip ? $product->unit_label : null,
            'booking_types' => $product instanceof Trip || $product instanceof Package ? array_map(fn (BookingType $type): string => $type->value, $product->bookingTypes()) : [],
            'route' => $product instanceof Package ? $product->stages->map(fn (PackageStage $stage): ?string => $stage->destination?->name)->filter()->unique()->values()->all() : [],
            'free_cancellation_hours' => $owner?->getAttribute('free_cancellation_hours'),
            // Partners book at least this many days before the service (supplier contract).
            // Trips release by the hour; release_days is that period in whole days, for the date pickers.
            'release_days' => match (true) {
                $owner instanceof Building => $owner->release_days,
                $owner instanceof Trip && $owner->release_hours !== null => (int) ceil($owner->release_hours / 24),
                default => null,
            },
            'release_hours' => $owner instanceof Trip ? $owner->release_hours : null,
            'deposit_percent' => $owner?->getAttribute('deposit_percent') !== null ? (float) $owner->getAttribute('deposit_percent') : null,
            'room' => $product instanceof Room ? $this->roomFacts($product) : null,
        ];
    }

    /**
     * Every price of a product for the resolved date (or its base prices), each as customer and partner price.
     *
     * @return array<string, mixed>
     */
    public function prices(Model $product, ResolvedPriceData $resolved, CommissionData $commission): array
    {
        $pair = fn (?float $customer): array => [
            'customer' => $this->currencies->money($customer),
            'partner' => $this->currencies->money($customer !== null ? $commission->apply($customer) : null),
        ];

        if ($product instanceof Room) {
            return $this->roomPrices($product, $resolved, $pair);
        }

        if (! $product instanceof Trip && ! $product instanceof Package) {
            return ['adult' => null, 'children' => [], 'tiers' => [], 'units' => [], 'addons' => [], 'meal_plans' => [], 'extra_bed' => null, 'cot' => null];
        }

        $perPerson = $product->pricing_mode === PricingMode::PerPerson;
        $adult = $product instanceof Package || $product->hasStandardPrice() ? $resolved->adult() : null;
        $policy = $this->policyOf($product->childPolicy, $product);

        return [
            'adult' => $adult !== null ? $pair($adult) : null,
            'children' => $adult !== null ? $this->children($policy, fn (ChildAgeBand $band): float => $band->applyTo($adult), $pair, $resolved->child()) : [],
            'tiers' => $product instanceof Trip && $perPerson && $product->supportsBookingType(BookingType::Private)
                ? $product->privateTiers->map(function (TripPrivateTier $tier) use ($resolved, $policy, $pair, $product): array {
                    $price = (float) $resolved->tier($tier->id);

                    return [
                        'id' => $tier->id,
                        'min_people' => $tier->min_people,
                        'max_people' => $tier->max_people,
                        ...$pair($price),
                        'children' => $this->children($policy, fn (ChildAgeBand $band): float => $this->prices->toBase($product, $tier->childPriceFor($band)) ?? $band->applyTo($price), $pair),
                    ];
                })->values()->all()
                : [],
            'units' => $product instanceof Trip && ! $perPerson
                ? $product->unitOptions->map(fn (TripUnitOption $option): array => ['id' => $option->id, 'name' => (string) $option->name, 'seats' => $option->seats, ...$pair($resolved->unit($option->id))])->values()->all()
                : [],
            'addons' => $product->addons->where('is_active', true)->map(fn (Addon $addon): array => [
                'id' => $addon->id,
                'name' => (string) $addon->name,
                'pricing_basis' => $addon->pricing_basis->value,
                ...$pair((float) $addon->price),
                'child' => $addon->child_price !== null ? $pair((float) $addon->child_price) : null,
                'child_max_age' => $addon->child_max_age,
                'child_free_max_age' => $addon->child_free_max_age,
            ])->values()->all(),
            'meal_plans' => [],
            'extra_bed' => null,
            'cot' => null,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function roomFacts(Room $room): array
    {
        $building = $room->building;

        return [
            'name' => (string) $room->name,
            'max_adults' => $room->max_adults,
            'max_children' => $room->max_children,
            'max_total' => $room->max_total,
            'beds' => $room->beds,
            'size_m2' => $room->size_m2,
            'view' => $room->view,
            'pricing_mode' => $room->pricing_mode->value,
            'meal_plans' => $room->mealPlans->map(fn (RoomMealPlan $plan): array => [
                'name' => (string) $plan->mealPlan->name,
                'included' => $plan->is_default,
                'adult_price' => $this->currencies->money($plan->adultSupplement()),
            ])->values()->all(),
            'building' => [
                'id' => $building->id,
                'slug' => $building->slug,
                'name' => (string) $building->name,
                'type' => $building->type->value,
                'stars' => $building->stars,
                'address' => $building->address,
                'cover_image' => $building->cover_image,
                'destination_slug' => $building->destination?->slug,
                'taxes_included' => $building->taxes_included,
                'amenities' => array_slice(Amenity::present($building->amenities), 0, 5),
            ],
        ];
    }

    /**
     * Children of a per-room room pay on one adult's share of the night, like the stay quote.
     *
     * @return array<string, mixed>
     */
    private function roomPrices(Room $room, ResolvedPriceData $resolved, callable $pair): array
    {
        $night = $resolved->night();
        $base = $night !== null && $room->pricing_mode === RoomPricingMode::PerRoom ? $night / max(1, $room->max_adults) : $night;
        $policy = $this->policyOf($room->childPolicy ?? $room->building->childPolicy, $room->childPolicy !== null ? $room : $room->building);

        return [
            'adult' => $room->pricing_mode === RoomPricingMode::PerPerson && $night !== null ? $pair($night) : null,
            'children' => $base !== null ? $this->children($policy, fn (ChildAgeBand $band): float => $band->applyTo($base), $pair) : [],
            'tiers' => [],
            'units' => [],
            'addons' => [],
            'meal_plans' => $room->mealPlans->map(fn (RoomMealPlan $plan): array => [
                'id' => $plan->meal_plan_id,
                'name' => (string) $plan->mealPlan->name,
                'included' => $plan->is_default,
                'adult' => $pair($plan->adultSupplement()),
                'child' => $pair($plan->childSupplement()),
            ])->values()->all(),
            'extra_bed' => $room->max_extra_beds > 0 ? $pair($this->prices->toBase($room, $room->extra_bed_price ?? 0)) : null,
            'cot' => $room->max_cots > 0 ? $pair($this->prices->toBase($room, $room->cot_price ?? 0)) : null,
        ];
    }

    /**
     * One price per age range of the children policy; a product without ranges has its single child price, when set.
     *
     * @return list<array<string, mixed>>
     */
    private function children(?ChildPolicy $policy, callable $priceOf, callable $pair, ?float $childPrice = null): array
    {
        if ($policy === null || $policy->bands->isEmpty()) {
            return $childPrice !== null ? [['min_age' => null, 'max_age' => null, 'position' => null, ...$pair($childPrice)]] : [];
        }

        if (! $policy->children_allowed) {
            return [];
        }

        return $policy->bands->map(fn (ChildAgeBand $band): array => [
            'min_age' => $band->min_age,
            'max_age' => $band->max_age,
            'position' => $band->child_position,
            ...$pair($priceOf($band->setRelation('policy', $policy))),
        ])->values()->all();
    }

    /**
     * The policy with its owner set, so fixed child prices convert from the owner's currency without a query per range.
     */
    private function policyOf(?ChildPolicy $policy, Model $owner): ?ChildPolicy
    {
        return $policy?->setRelation('owner', $owner);
    }
}
