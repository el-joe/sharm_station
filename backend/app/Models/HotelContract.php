<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A supplier rate sheet (hotel contract or special offer) transcribed from its source PDF, with the import report.
 */
#[Fillable([
    'source_file', 'supplier', 'hotel_name', 'building_id', 'season', 'travel_from', 'travel_to', 'booking_until', 'status',
    'data', 'report', 'extracted_on', 'imported_at',
])]
class HotelContract extends Model
{
    public const STATUS_CURRENT = 'current';

    public const STATUS_EXPIRED = 'expired';

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'travel_from' => 'date',
            'travel_to' => 'date',
            'booking_until' => 'date',
            'extracted_on' => 'date',
            'imported_at' => 'datetime',
            'data' => 'array',
            'report' => 'array',
        ];
    }

    /**
     * @return BelongsTo<Building, $this>
     */
    public function building(): BelongsTo
    {
        return $this->belongsTo(Building::class);
    }
}
