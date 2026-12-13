<?php

namespace App\Models;

use App\Enums\AddonPricingBasis;
use App\Enums\BookingType;
use App\Models\Concerns\HasTranslations;
use App\Models\Concerns\LogsActivity;
use Database\Factories\AddonFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\MorphToMany;

#[Fillable(['name', 'description', 'image', 'price', 'child_free_max_age', 'child_price', 'child_max_age', 'pricing_basis', 'required', 'max_quantity', 'booking_types', 'is_active'])]
class Addon extends Model
{
    /** @use HasFactory<AddonFactory> */
    use HasFactory, HasTranslations, LogsActivity;

    /**
     * @var list<string>
     */
    protected array $translatable = ['name', 'description'];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'price' => 'decimal:2',
            'child_price' => 'decimal:2',
            'child_max_age' => 'integer',
            'child_free_max_age' => 'integer',
            'pricing_basis' => AddonPricingBasis::class,
            'required' => 'boolean',
            'max_quantity' => 'integer',
            'booking_types' => 'array',
            'is_active' => 'boolean',
        ];
    }

    /**
     * @return MorphToMany<Trip, $this>
     */
    public function trips(): MorphToMany
    {
        return $this->morphedByMany(Trip::class, 'assignable', 'addon_assignments');
    }

    /**
     * @return MorphToMany<Package, $this>
     */
    public function packages(): MorphToMany
    {
        return $this->morphedByMany(Package::class, 'assignable', 'addon_assignments');
    }

    /** Price a child of this age pays (0 = free band), or null when the adult price applies. */
    public function childPriceFor(int $age): ?float
    {
        if ($this->child_free_max_age !== null && $age <= $this->child_free_max_age) {
            return 0.0;
        }

        return $this->child_price !== null && $this->child_max_age !== null && $age <= $this->child_max_age ? (float) $this->child_price : null;
    }

    /** Admin/site summary of the age bands, e.g. "Free up to 3 · 2.00 up to 8". */
    public function childPolicySummary(): ?string
    {
        $bands = array_filter([
            $this->child_free_max_age !== null ? "Free up to {$this->child_free_max_age}" : null,
            $this->child_price !== null && $this->child_max_age !== null ? number_format((float) $this->child_price, 2)." up to {$this->child_max_age}" : null,
        ]);

        return $bands === [] ? null : implode(' · ', $bands);
    }

    public function appliesTo(BookingType $bookingType): bool
    {
        return empty($this->booking_types) || in_array($bookingType->value, $this->booking_types, true);
    }
}
