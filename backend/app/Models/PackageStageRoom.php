<?php

namespace App\Models;

use App\Enums\PublishStatus;
use App\Enums\RoomStatus;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Accommodation room the customer can add to one package stage: name, capacity, price, child policy and
 * availability all come from the room and its building.
 */
#[Fillable(['package_stage_id', 'room_id', 'sort'])]
class PackageStageRoom extends Model
{
    /**
     * @return BelongsTo<PackageStage, $this>
     */
    public function stage(): BelongsTo
    {
        return $this->belongsTo(PackageStage::class, 'package_stage_id');
    }

    /**
     * @return BelongsTo<Room, $this>
     */
    public function room(): BelongsTo
    {
        return $this->belongsTo(Room::class);
    }

    /**
     * Offered only while the room is active and its building published.
     */
    public function isBookable(): bool
    {
        return $this->room !== null && $this->room->status === RoomStatus::Active && $this->room->building?->status === PublishStatus::Published;
    }

    /**
     * "Hotel Nile View · Deluxe double, Nile view".
     */
    public function label(): string
    {
        return trim(($this->room?->building?->name ?? '').' · '.($this->room?->name ?? ''), ' ·');
    }
}
