<?php

namespace App\Http\Resources\V1;

use App\DTOs\Building\BuildingListingItemData;
use App\Models\Destination;
use App\Models\Trip;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * One "Complete your trip" section of BookingRecommendationService: a prefilled transfer, stays or trips.
 *
 * @property array<string, mixed> $resource
 */
class BookingRecommendationResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $section = $this->resource;
        /** @var Destination $destination */
        $destination = $section['destination'];

        return [
            'kind' => $section['kind'],
            'destination' => ['name' => $destination->name, 'slug' => $destination->slug],
            'transfer' => $section['transfer'] ?? null,
            'prefill' => $section['prefill'] ?? null,
            'items' => match ($section['kind']) {
                'stays' => $section['items']->map(fn (BuildingListingItemData $item): array => (new BuildingListingResource($item))->toArray($request))->all(),
                'trips' => $section['items']->map(fn (Trip $trip): array => (new TripCardResource($trip))->toArray($request))->all(),
                default => [],
            },
        ];
    }
}
