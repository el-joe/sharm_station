<?php

namespace App\DTOs\Pricing;

/**
 * One room added to a trip or package with the guests allocated to it: a cabin of a Nile trip ($roomOptionId), or an
 * accommodation room of the destination's hotels ($roomId, with the package stage it is for; 0 for trips).
 */
final readonly class RoomOptionSelectionData
{
    /**
     * @param  list<int>  $childAges
     */
    public function __construct(
        public ?int $roomOptionId,
        public int $adults,
        public array $childAges = [],
        public ?int $roomId = null,
        public int $stagePosition = 0,
        public int $extraBeds = 0,
        public int $cots = 0,
        public ?int $mealPlanId = null,
    ) {}

    /**
     * @param  array<string, mixed>  $data  {room_option_id, adults, children_ages[]} or {room_id, stage_position?, adults, children_ages[], extra_beds?, cots?, meal_plan_id?}
     */
    public static function fromArray(array $data): self
    {
        return new self(
            roomOptionId: isset($data['room_option_id']) ? (int) $data['room_option_id'] : null,
            adults: (int) ($data['adults'] ?? 0),
            childAges: array_values(array_map('intval', $data['children_ages'] ?? $data['child_ages'] ?? [])),
            roomId: isset($data['room_id']) ? (int) $data['room_id'] : null,
            stagePosition: (int) ($data['stage_position'] ?? 0),
            extraBeds: (int) ($data['extra_beds'] ?? 0),
            cots: (int) ($data['cots'] ?? 0),
            mealPlanId: isset($data['meal_plan_id']) ? (int) $data['meal_plan_id'] : null,
        );
    }

    public function guests(): int
    {
        return $this->adults + count($this->childAges);
    }

    public function isHotelRoom(): bool
    {
        return $this->roomId !== null;
    }

    /**
     * The same room as an accommodation allocation, for the RoomPricingEngine.
     */
    public function allocation(): RoomAllocationData
    {
        return new RoomAllocationData((int) $this->roomId, $this->adults, $this->childAges, $this->extraBeds, $this->cots, $this->mealPlanId);
    }
}
