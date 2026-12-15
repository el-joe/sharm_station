<?php

namespace App\Models;

use App\Models\Concerns\HasTranslations;
use App\Models\Concerns\LogsActivity;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

/**
 * A "what's included" chip of trip cards (hotel pickup, snorkeling...): translated name and an icon of the shared icon
 * library (Amenity::ICONS). Trips store the codes in their JSON `card_features` column.
 */
#[Fillable(['code', 'name', 'icon', 'sort', 'is_active'])]
class TripCardFeature extends Model
{
    use HasTranslations, LogsActivity;

    /** Cards show at most this many. */
    public const CARD_LIMIT = 3;

    /**
     * @var list<string>
     */
    protected array $translatable = ['name'];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['is_active' => 'boolean', 'sort' => 'integer'];
    }

    /**
     * Active features for the trip form: code => name.
     *
     * @return array<string, string>
     */
    public static function options(): array
    {
        return static::query()->where('is_active', true)->orderBy('sort')->orderBy('id')->get()
            ->mapWithKeys(fn (self $feature): array => [$feature->code => (string) $feature->name])->all();
    }

    /**
     * Codes of a trip as shown on cards, in the trip's order: code, label and icon (inactive features hidden).
     *
     * @param  list<string>|null  $codes
     * @return list<array{code: string, label: string, icon: string}>
     */
    public static function present(?array $codes): array
    {
        if (! $codes) {
            return [];
        }

        $all = once(fn () => static::query()->get()->keyBy('code'));

        return array_values(array_filter(array_map(function (string $code) use ($all): ?array {
            $feature = $all->get($code);

            if ($feature === null) {
                return ['code' => $code, 'label' => Str::headline($code), 'icon' => 'check'];
            }

            return $feature->is_active ? ['code' => $code, 'label' => (string) $feature->name, 'icon' => $feature->icon] : null;
        }, $codes)));
    }
}
