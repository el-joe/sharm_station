<?php

namespace App\Http\Resources\V1;

use App\Enums\BookingType;
use App\Enums\TripType;
use App\Http\Resources\V1\Concerns\PresentsLabels;
use App\Http\Resources\V1\Concerns\PresentsPrices;
use App\Models\Trip;
use App\Models\TripCardFeature;
use App\Models\TripMedia;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Trip
 */
class TripCardResource extends JsonResource
{
    use PresentsLabels, PresentsPrices;

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'slug' => $this->localizedSlug(),
            'type' => $this->type->value,
            'category' => $this->category,
            'title' => $this->title,
            'summary' => $this->summary,
            'cover_image' => $this->cover_image,
            'destination' => $this->whenLoaded('destination', fn (): array => [
                'name' => $this->destination->name,
                'slug' => $this->destination->slug,
            ]),
            'duration_hours' => $this->duration_hours !== null ? (float) $this->duration_hours : null,
            'days' => $this->days,
            'nights' => $this->nights,
            'pricing_mode' => $this->pricing_mode->value,
            'booking_types' => array_map(fn (BookingType $type): string => $type->value, $this->bookingTypes()),
            'min_persons' => $this->min_persons,
            'max_persons' => $this->max_persons,
            'from_price' => $this->groupFromPrice($this->resource, $this->from_price),
            'price_unit' => $this->pricing_mode->value,
            'free_cancellation_hours' => $this->free_cancellation_hours,
            'featured' => $this->featured,
            'card_badge' => $this->card_badge?->value,
            // Own ribbon wording; without it the website writes the label of card_badge.
            'card_badge_text' => filled($this->card_badge_text) ? (string) $this->card_badge_text : null,
            'card_features' => TripCardFeature::present($this->card_features),
            'unit_label' => $this->unit_label,
            'media' => $this->whenLoaded('media', fn () => $this->media->map(fn (TripMedia $media): array => ['path' => $media->path, 'alt' => $media->alt])->values()),
            'recent_bookings' => $this->whenCounted('recent_bookings'),
            'guide_languages' => $this->catalogLabels('languages', $this->guide_languages),
            'rating' => $this->googleRating($request)['rating'],
            'reviews_count' => $this->googleRating($request)['reviews_count'],
            'nile' => $this->when($this->type === TripType::Nile, fn (): array => [
                'vessel_name' => $this->vessel_name,
                'itinerary_from' => $this->itinerary_from,
                'itinerary_to' => $this->itinerary_to,
                'meal_type_label' => $this->catalogLabel('meal_types', $this->meal_type),
                ...$this->bestCabin(),
            ]),
        ];
    }

    /**
     * The highest-rated cabin: the card's "5★ Luxury" badge and its cabin chip.
     *
     * @return array{stars: int|null, cabin_label: string|null}
     */
    private function bestCabin(): array
    {
        $cabin = collect($this->cabins ?? [])->sortByDesc(fn (array $cabin): int => (int) ($cabin['stars'] ?? 0))->first();
        $label = $cabin['label'] ?? null;

        return [
            'stars' => isset($cabin['stars']) ? (int) $cabin['stars'] : null,
            'cabin_label' => match (true) {
                $cabin === null => null,
                is_array($label) => $label[app()->getLocale()] ?? $label['en'] ?? reset($label),
                default => $label ?? $this->catalogLabel('cabin_types', $cabin['type'] ?? 'standard'),
            },
        ];
    }
}
