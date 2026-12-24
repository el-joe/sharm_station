<?php

namespace App\Models;

use App\Models\Concerns\HasTranslations;
use App\Models\Concerns\LogsActivity;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/**
 * A trip category (safari, marine, cultural...): translated name. Trips store the code in their `category` column.
 */
#[Fillable(['code', 'name', 'sort', 'is_active'])]
class TripCategory extends Model
{
    use HasTranslations, LogsActivity;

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
     * Active categories for the trip form: code => name.
     *
     * @return array<string, string>
     */
    public static function options(): array
    {
        return static::query()->where('is_active', true)->orderBy('sort')->orderBy('id')->get()
            ->mapWithKeys(fn (self $category): array => [$category->code => (string) $category->name])->all();
    }
}
