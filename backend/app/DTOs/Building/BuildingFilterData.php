<?php

namespace App\DTOs\Building;

use App\DTOs\Room\RoomFilterData;
use App\Enums\BuildingType;
use Illuminate\Foundation\Http\FormRequest;

/**
 * Filters of the property listing (GET /buildings): the room filters every listed room must match, plus the
 * building type, the building-level sort and the building page.
 */
final readonly class BuildingFilterData
{
    public function __construct(
        public RoomFilterData $rooms,
        public ?BuildingType $buildingType = null,
        public string $sort = 'recommended',
        public int $perPage = 8,
        public int $page = 1,
        /** @var list<string> Amenity codes every listed building must have. */
        public array $amenities = [],
        public ?float $ratingMin = null,
    ) {}

    /**
     * @param  array<string, mixed>  $data
     */
    public static function fromArray(array $data): self
    {
        $roomFilters = $data;
        unset($roomFilters['type'], $roomFilters['sort'], $roomFilters['per_page'], $roomFilters['page'], $roomFilters['amenities'], $roomFilters['rating_min']);

        return new self(
            rooms: RoomFilterData::fromArray($roomFilters),
            buildingType: isset($data['type']) ? BuildingType::from($data['type']) : null,
            sort: $data['sort'] ?? 'recommended',
            perPage: (int) ($data['per_page'] ?? 8),
            page: (int) ($data['page'] ?? 1),
            amenities: array_values(array_filter((array) ($data['amenities'] ?? []), 'is_string')),
            ratingMin: isset($data['rating_min']) ? (float) $data['rating_min'] : null,
        );
    }

    public static function fromRequest(FormRequest $request): self
    {
        return self::fromArray($request->validated());
    }

    public function withRooms(RoomFilterData $rooms): self
    {
        return new self($rooms, $this->buildingType, $this->sort, $this->perPage, $this->page, $this->amenities, $this->ratingMin);
    }
}
