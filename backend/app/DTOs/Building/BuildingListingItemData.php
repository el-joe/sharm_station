<?php

namespace App\DTOs\Building;

use App\Enums\RoomType;
use App\Models\Building;
use App\Models\Room;
use Illuminate\Support\Collection;

/**
 * One property of the listing: its matching rooms (available first, then cheapest) and the price summary.
 */
final readonly class BuildingListingItemData
{
    /**
     * @param  Collection<int, Room>  $rooms
     * @param  list<array{room_type: RoomType, count: int, from_price: float|null}>  $roomTypes
     */
    public function __construct(
        public Building $building,
        public Collection $rooms,
        public int $availableCount,
        public ?float $fromPrice,
        public array $roomTypes,
    ) {}
}
