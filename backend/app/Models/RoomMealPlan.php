<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A meal plan offered by a room: supplement per adult and per child per night (EUR, on top of the room price).
 * The default plan is the one included in the room price, so its supplements do not apply.
 */
#[Fillable(['room_id', 'meal_plan_id', 'adult_price', 'child_price', 'is_default'])]
class RoomMealPlan extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['adult_price' => 'decimal:2', 'child_price' => 'decimal:2', 'is_default' => 'boolean'];
    }

    /**
     * @return BelongsTo<Room, $this>
     */
    public function room(): BelongsTo
    {
        return $this->belongsTo(Room::class);
    }

    /**
     * @return BelongsTo<MealPlan, $this>
     */
    public function mealPlan(): BelongsTo
    {
        return $this->belongsTo(MealPlan::class);
    }

    /**
     * Supplement per adult per night (0 for the included plan).
     */
    public function adultSupplement(): float
    {
        return $this->is_default ? 0.0 : (float) $this->adult_price;
    }

    /**
     * Supplement per child per night (0 for the included plan).
     */
    public function childSupplement(): float
    {
        return $this->is_default ? 0.0 : (float) $this->child_price;
    }
}
