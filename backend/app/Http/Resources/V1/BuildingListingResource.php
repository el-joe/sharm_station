<?php

namespace App\Http\Resources\V1;

use App\DTOs\Building\BuildingListingItemData;
use App\Http\Resources\V1\Concerns\PresentsLabels;
use App\Http\Resources\V1\Concerns\PresentsPrices;
use App\Models\Amenity;
use App\Models\Room;
use App\Services\MediaService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Str;

/**
 * Property card of the Accommodation page: building card data, a price list per room type and the room cards.
 *
 * @property BuildingListingItemData $resource
 */
class BuildingListingResource extends JsonResource
{
    use PresentsLabels, PresentsPrices;

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $item = $this->resource;
        $building = $item->building;
        $typeKey = "catalog.building_types.{$building->type->value}";
        $typeLabel = __($typeKey);

        return [
            ...(new BuildingCardResource($building))->toArray($request),
            'type_label' => $typeLabel === $typeKey ? $building->type->label() : $typeLabel,
            'summary' => $this->summary($building->description),
            'amenity_labels' => array_column(Amenity::present($building->amenities), 'label'),
            'amenity_details' => array_map(fn (array $amenity): array => ['label' => $amenity['label'], 'icon' => $amenity['icon']], Amenity::present($building->amenities)),
            'card_badge' => $building->card_badge?->value,
            'media' => MediaService::present($building->gallery),
            'free_cancellation_hours' => $building->free_cancellation_hours,
            'rooms_count' => $item->rooms->count(),
            'available_count' => $item->availableCount,
            'from_price' => $this->money($item->fromPrice),
            'room_types' => array_map(fn (array $type): array => [
                'room_type' => $type['room_type']->value,
                'label' => $this->catalogLabel('room_types', $type['room_type']->value),
                'count' => $type['count'],
                'from_price' => $this->money($type['from_price']),
            ], $item->roomTypes),
            'rooms' => $item->rooms->map(fn (Room $room): array => (new RoomCardResource($room))->toArray($request))->values()->all(),
        ];
    }

    private function summary(mixed $description): ?string
    {
        if (! is_string($description) || trim($description) === '') {
            return null;
        }

        $text = trim((string) preg_replace('/\s+/u', ' ', html_entity_decode(strip_tags($description), ENT_QUOTES | ENT_HTML5)));

        return Str::limit($text, 160);
    }
}
