<?php

namespace App\Models;

use App\Models\Concerns\HasTranslations;
use App\Models\Concerns\LogsActivity;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

/**
 * An amenity of buildings and rooms (Wi-Fi, pool...). Buildings and rooms store the `code` in their JSON
 * `amenities` column; this model gives it a translated name and an icon.
 */
#[Fillable(['code', 'name', 'icon', 'category', 'is_featured', 'sort', 'is_active'])]
class Amenity extends Model
{
    use HasTranslations, LogsActivity;

    /**
     * Groups of the full amenities list on the website, in display order (labels: frontend buildingPage.amenityCategories).
     *
     * @var array<string, string>
     */
    public const CATEGORIES = [
        'internet' => 'Internet', 'transport' => 'Parking and transport', 'food' => 'Food and drink',
        'wellness' => 'Pool, beach and wellness', 'activities' => 'Activities and entertainment', 'room' => 'In the room',
        'services' => 'Services', 'accessibility' => 'Accessibility', 'general' => 'General',
    ];

    /**
     * Icons the website can draw (key => admin label), shared by amenities, Nile facilities and trip card features.
     * Keep in sync with AMENITY_ICONS in frontend/components/accommodation/AmenityIcon.tsx.
     *
     * @var array<string, string>
     */
    public const ICONS = [
        'wifi' => 'Wi-Fi', 'pool' => 'Pool', 'beach' => 'Umbrella', 'palm' => 'Palm tree', 'sea_view' => 'Waves',
        'breakfast' => 'Coffee cup', 'restaurant' => 'Cutlery', 'bar' => 'Wine glass', 'room_service' => 'Bell',
        'reception' => 'Reception', 'shuttle' => 'Bus', 'car' => 'Car', 'plane' => 'Plane', 'parking' => 'Parking sign',
        'spa' => 'Flower', 'gym' => 'Dumbbell', 'kids' => 'Baby', 'family' => 'People', 'games' => 'Games', 'bike' => 'Bicycle',
        'air_conditioning' => 'Air vent', 'heating' => 'Heater', 'kitchen' => 'Cooking pot', 'minibar' => 'Fridge', 'safe' => 'Safe',
        'balcony' => 'Railing', 'terrace' => 'Sun', 'garden' => 'Trees', 'mountain_view' => 'Mountain', 'tv' => 'TV',
        'workspace' => 'Laptop', 'elevator' => 'Lift', 'laundry' => 'Laundry', 'ironing' => 'Shirt',
        'hairdryer' => 'Wind', 'bathtub' => 'Bathtub', 'shower' => 'Shower', 'sofa' => 'Sofa', 'pets' => 'Paw print',
        'accessible' => 'Accessibility', 'smoke_free' => 'No smoking', 'lock' => 'Lock', 'sparkles' => 'Sparkles', 'check' => 'Check',
        'fish' => 'Fish', 'ship' => 'Ship', 'landmark' => 'Landmark', 'bed' => 'Bed', 'guide' => 'Guide', 'camera' => 'Camera',
        'ticket' => 'Ticket', 'sailboat' => 'Sailboat', 'anchor' => 'Anchor', 'compass' => 'Compass', 'tent' => 'Tent', 'star' => 'Star',
    ];

    /**
     * @var list<string>
     */
    protected array $translatable = ['name'];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['is_active' => 'boolean', 'is_featured' => 'boolean', 'sort' => 'integer'];
    }

    /**
     * Active amenities for the building and room forms: code => name.
     *
     * @return array<string, string>
     */
    public static function options(): array
    {
        return static::query()->where('is_active', true)->orderBy('sort')->orderBy('id')->get()
            ->mapWithKeys(fn (self $amenity): array => [$amenity->code => (string) $amenity->name])->all();
    }

    /**
     * Codes as shown on the website, in the admin's order: code, label and icon. Codes with no amenity (free text from
     * older data or AI suggestions) keep a headline label and the default icon; inactive amenities are hidden.
     *
     * @param  list<string>|null  $codes
     * @return list<array{code: string, label: string, icon: string, category: string, featured: bool}>
     */
    public static function present(?array $codes): array
    {
        if (! $codes) {
            return [];
        }

        $all = once(fn () => static::query()->orderBy('sort')->orderBy('id')->get()->keyBy('code'));

        $known = $all->filter(fn (self $a): bool => $a->is_active && in_array($a->code, $codes, true))
            ->map(fn (self $a): array => ['code' => $a->code, 'label' => (string) $a->name, 'icon' => $a->icon, 'category' => $a->category, 'featured' => $a->is_featured])->values()->all();
        $unknown = array_map(fn (string $code): array => ['code' => $code, 'label' => Str::headline($code), 'icon' => 'check', 'category' => 'general', 'featured' => false],
            array_values(array_diff($codes, $all->keys()->all())));

        return [...$known, ...$unknown];
    }
}
