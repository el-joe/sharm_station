<?php

namespace App\Models;

use App\Enums\DiscountType;
use App\Services\CurrencyService;
use Database\Factories\ChildAgeBandFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['child_policy_id', 'min_age', 'max_age', 'child_position', 'discount_type', 'discount_value', 'sort'])]
class ChildAgeBand extends Model
{
    /** @use HasFactory<ChildAgeBandFactory> */
    use HasFactory;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'min_age' => 'integer',
            'max_age' => 'integer',
            'child_position' => 'integer',
            'discount_type' => DiscountType::class,
            'discount_value' => 'decimal:2',
        ];
    }

    /**
     * @return BelongsTo<ChildPolicy, $this>
     */
    public function policy(): BelongsTo
    {
        return $this->belongsTo(ChildPolicy::class, 'child_policy_id');
    }

    /**
     * Child price derived from the adult price (EUR); never below zero. Fixed prices and amounts are entered in the
     * policy owner's price currency and converted to EUR.
     */
    public function applyTo(float $adultPrice): float
    {
        $value = (float) $this->discount_value;

        if (in_array($this->discount_type, [DiscountType::FixedAmount, DiscountType::FixedPrice], true)) {
            $value *= $this->toBaseFactor();
        }

        $price = match ($this->discount_type) {
            DiscountType::Free => 0.0,
            DiscountType::Percent => $adultPrice * (1 - $value / 100),
            DiscountType::FixedAmount => $adultPrice - $value,
            DiscountType::FixedPrice => $value,
        };

        return round(max(0.0, $price), 2);
    }

    /**
     * Stable key of the age range ("4-8"): bands are re-created on every save, so prices elsewhere key on the range.
     */
    public function key(): string
    {
        return $this->min_age.'-'.$this->max_age.($this->child_position !== null ? '#'.$this->child_position : '');
    }

    public static function ordinal(int $position): string
    {
        return $position.match ($position) {
            1 => 'st',
            2 => 'nd',
            3 => 'rd',
            default => 'th',
        };
    }

    private function toBaseFactor(): float
    {
        $owner = $this->policy?->owner;

        return $owner !== null && method_exists($owner, 'priceCurrency') ? app(CurrencyService::class)->toBaseFactor($owner->priceCurrency()) : 1.0;
    }

    public function label(): string
    {
        $range = __('pricing.years', ['from' => $this->min_age, 'to' => $this->max_age]);

        if ($this->child_position !== null) {
            $range = __('pricing.nth_child', ['nth' => app()->getLocale() === 'it' ? $this->child_position.'°' : self::ordinal($this->child_position), 'range' => $range]);
        }

        return match ($this->discount_type) {
            DiscountType::Free => __('pricing.free', ['range' => $range]),
            DiscountType::Percent => __('pricing.percent_off', ['range' => $range, 'percent' => rtrim(rtrim((string) $this->discount_value, '0'), '.')]),
            DiscountType::FixedAmount => __('pricing.amount_off', ['range' => $range, 'amount' => $this->discount_value]),
            DiscountType::FixedPrice => $range,
        };
    }
}
