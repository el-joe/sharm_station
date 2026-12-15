<?php

namespace App\Services;

use App\DTOs\Building\BuildingFilterData;
use App\DTOs\Building\BuildingListingItemData;
use App\Enums\RoomUnavailableReason;
use App\Models\Room;
use App\Repositories\Contracts\RoomRepositoryInterface;
use App\Services\Pricing\PriceResolver;
use App\Services\Pricing\RoomPricingEngine;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Pagination\Paginator;
use Illuminate\Support\Collection;

/**
 * Property listing of the Accommodation page (GET /buildings): the rooms matching the /rooms filters, grouped by
 * building and paginated per building. The catalogue is small, so the matching rooms are loaded at once.
 */
class BuildingListingService
{
    public function __construct(
        private readonly RoomRepositoryInterface $rooms,
        private readonly SeasonPriceService $seasons,
        private readonly CurrencyService $currencies,
        private readonly NationalityService $nationalities,
        private readonly RoomPricingEngine $engine,
        private readonly GoogleReviewService $reviews,
        private readonly PriceResolver $prices,
    ) {}

    /**
     * @return LengthAwarePaginator<int, BuildingListingItemData>
     */
    public function paginate(BuildingFilterData $filters): LengthAwarePaginator
    {
        $roomFilters = $filters->rooms->withPriceBounds(
            $filters->rooms->priceMin !== null ? $this->currencies->toEur($filters->rooms->priceMin) : null,
            $filters->rooms->priceMax !== null ? $this->currencies->toEur($filters->rooms->priceMax) : null,
        );
        $checksAvailability = $roomFilters->checksAvailability();
        $groupId = $this->nationalities->currentGroup()->id;
        $prices = [];

        foreach ($rooms = $this->rooms->allBookable($roomFilters, $filters->buildingType) as $room) {
            $room->setAttribute('unavailable_reasons', $checksAvailability ? array_map(
                fn (RoomUnavailableReason $reason): string => $reason->value,
                $room->unavailableReasons($roomFilters->nights(), $roomFilters->guests),
            ) : []);
            $stored = $room->from_price ?? $this->prices->toBase($room, $room->base_price);
            $prices[$room->id] = $this->seasons->groupFromPrice($room, $groupId) ?? ($stored !== null ? (float) $stored : null);

            if ($roomFilters->nights() !== null) {
                $room->setAttribute('stay_price', $this->engine->estimateStay($room, $roomFilters->checkIn, $roomFilters->checkOut, $roomFilters->guests ?? 1, $groupId));
            }
        }

        $items = $rooms
            ->groupBy('building_id')
            ->map(fn (Collection $buildingRooms): BuildingListingItemData => $this->item($buildingRooms, $prices))
            ->filter(fn (BuildingListingItemData $item): bool => $this->matchesBuildingFilters($item, $filters))
            ->values();

        $items = $this->sort($items, $filters->sort, $checksAvailability);
        $page = max(1, $filters->page);

        return (new LengthAwarePaginator(
            $items->forPage($page, $filters->perPage)->values(),
            $items->count(),
            $filters->perPage,
            $page,
            ['path' => Paginator::resolveCurrentPath(), 'pageName' => 'page'],
        ))->withQueryString();
    }

    /**
     * @param  Collection<int, Room>  $rooms
     * @param  array<int, float|null>  $prices  Customer "from" price per room id (EUR, request's nationality group).
     */
    private function item(Collection $rooms, array $prices): BuildingListingItemData
    {
        $isAvailable = fn (Room $room): bool => $room->getAttribute('unavailable_reasons') === [];
        $priceOf = fn (Room $room): float => $prices[$room->id] ?? PHP_FLOAT_MAX;

        $rooms = $rooms
            ->sort(fn (Room $a, Room $b): int => [! $isAvailable($a), $priceOf($a), $a->sort, $a->id] <=> [! $isAvailable($b), $priceOf($b), $b->sort, $b->id])
            ->values();
        $building = $rooms->first()->building;
        $rooms->each(fn (Room $room) => $room->setRelation('building', $building));

        $cheapest = fn (Collection $group): ?float => $prices[($group->first($isAvailable) ?? $group->first())->id] ?? null;

        $roomTypes = $rooms
            ->groupBy(fn (Room $room): string => $room->room_type->value)
            ->map(fn (Collection $group): array => [
                'room_type' => $group->first()->room_type,
                'count' => $group->count(),
                'from_price' => $cheapest($group),
            ])
            ->sortBy(fn (array $type): float => $type['from_price'] ?? PHP_FLOAT_MAX)
            ->values()
            ->all();

        return new BuildingListingItemData(
            building: $building,
            rooms: $rooms,
            availableCount: $rooms->filter($isAvailable)->count(),
            fromPrice: $cheapest($rooms),
            roomTypes: $roomTypes,
        );
    }

    /**
     * Facilities (every chosen amenity) and the minimum Google rating; a building with no rating fails a rating filter.
     */
    private function matchesBuildingFilters(BuildingListingItemData $item, BuildingFilterData $filters): bool
    {
        $building = $item->building;

        if (array_diff($filters->amenities, $building->amenities ?? []) !== []) {
            return false;
        }

        if ($filters->ratingMin !== null) {
            $rating = $this->reviews->rating($building->google_place_id)['rating'] ?? null;

            return $rating !== null && $rating >= $filters->ratingMin;
        }

        return true;
    }

    /**
     * Buildings with nothing bookable for the searched stay go last whatever the sort.
     *
     * @param  Collection<int, BuildingListingItemData>  $items
     * @return Collection<int, BuildingListingItemData>
     */
    private function sort(Collection $items, string $sort, bool $checksAvailability): Collection
    {
        $key = fn (BuildingListingItemData $item): array => [
            $checksAvailability && $item->availableCount === 0 ? 1 : 0,
            ...match ($sort) {
                'price_asc' => [$item->fromPrice ?? PHP_FLOAT_MAX],
                'price_desc' => [-($item->fromPrice ?? 0)],
                'stars' => [-($item->building->stars ?? 0), $item->fromPrice ?? PHP_FLOAT_MAX],
                default => [$item->building->featured ? 0 : 1],
            },
            $item->building->id,
        ];

        return $items->sort(fn (BuildingListingItemData $a, BuildingListingItemData $b): int => $key($a) <=> $key($b))->values();
    }
}
