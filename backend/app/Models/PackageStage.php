<?php

namespace App\Models;

use Database\Factories\PackageStageFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['package_id', 'destination_id', 'position', 'days', 'nights'])]
class PackageStage extends Model
{
    /** @use HasFactory<PackageStageFactory> */
    use HasFactory;

    /**
     * @return BelongsTo<Package, $this>
     */
    public function package(): BelongsTo
    {
        return $this->belongsTo(Package::class);
    }

    /**
     * @return BelongsTo<Destination, $this>
     */
    public function destination(): BelongsTo
    {
        return $this->belongsTo(Destination::class);
    }

    /**
     * @return HasMany<PackageStageTrip, $this>
     */
    public function stageTrips(): HasMany
    {
        return $this->hasMany(PackageStageTrip::class)->orderBy('day_number')->orderBy('sort');
    }

    /**
     * Accommodation rooms the customer can add for this stage.
     *
     * @return HasMany<PackageStageRoom, $this>
     */
    public function stageRooms(): HasMany
    {
        return $this->hasMany(PackageStageRoom::class)->orderBy('sort');
    }

    /**
     * Hotels the customer can book for the stage ("Hotel Nile View 4★"), from its bookable accommodation rooms;
     * null when none (or when the rooms are not loaded). Hotels are an extra, never part of the package price.
     */
    public function hotelNames(): ?string
    {
        if (! $this->relationLoaded('stageRooms')) {
            return null;
        }

        $names = $this->stageRooms->filter(fn (PackageStageRoom $offer): bool => $offer->isBookable())
            ->map(fn (PackageStageRoom $offer): string => $offer->room->building->name.($offer->room->building->stars ? ' '.$offer->room->building->stars.'★' : ''))
            ->unique()->values()->all();

        return $names === [] ? null : implode(', ', $names);
    }
}
