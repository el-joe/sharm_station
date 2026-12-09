<?php

namespace App\DTOs\Package;

/**
 * One stage of a package: destination, days and nights, the trips placed on its days and the accommodation rooms
 * the customer can add for it (hotels are an extra, not part of the package price).
 */
final readonly class PackageStageData
{
    /**
     * @param  list<array{day_number: int, trip_id: int}>  $trips  day_number is the day inside the stage
     * @param  list<int>  $roomIds  accommodation rooms offered for the stage, in order
     */
    public function __construct(
        public int $destinationId,
        public int $days,
        public int $nights,
        public array $trips = [],
        public array $roomIds = [],
    ) {}

    /**
     * @param  array<string, mixed>  $data
     */
    public static function fromArray(array $data): self
    {
        return new self(
            destinationId: (int) $data['destination_id'],
            days: (int) $data['days'],
            nights: (int) ($data['nights'] ?? 0),
            trips: array_values(array_map(fn (array $trip): array => [
                'day_number' => (int) $trip['day_number'],
                'trip_id' => (int) $trip['trip_id'],
            ], array_filter($data['trips'] ?? [], fn ($trip): bool => is_array($trip) && filled($trip['trip_id'] ?? null)))),
            roomIds: array_values(array_unique(array_map('intval', array_filter((array) ($data['room_ids'] ?? []), fn ($id): bool => filled($id))))),
        );
    }
}
