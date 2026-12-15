<?php

namespace App\Models;

use App\Models\Concerns\LogsActivity;
use App\Models\Concerns\RevalidatesWebsite;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

/**
 * A guest review of a trip, package, accommodation (building) or transfer: from a client's completed booking or entered
 * by staff. Only approved reviews are shown.
 */
#[Fillable([
    'reviewable_type', 'reviewable_id', 'booking_id', 'user_id', 'author_name', 'author_country', 'rating', 'title', 'body',
    'locale', 'source', 'status', 'travelled_on',
])]
class Review extends Model
{
    use LogsActivity, RevalidatesWebsite;

    public const SOURCE_CLIENT = 'client';

    public const SOURCE_ADMIN = 'admin';

    public const STATUSES = ['pending' => 'Pending', 'approved' => 'Approved', 'rejected' => 'Rejected'];

    /**
     * Products that can be reviewed: morph alias => admin label.
     *
     * @var array<string, string>
     */
    public const REVIEWABLE_TYPES = ['trip' => 'Trip / Nile trip', 'package' => 'Package', 'building' => 'Accommodation', 'transfer_hub' => 'Transfer'];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['rating' => 'integer', 'travelled_on' => 'date'];
    }

    /**
     * @return MorphTo<Model, $this>
     */
    public function reviewable(): MorphTo
    {
        return $this->morphTo();
    }

    /**
     * @return BelongsTo<Booking, $this>
     */
    public function booking(): BelongsTo
    {
        return $this->belongsTo(Booking::class);
    }

    /**
     * @param  Builder<self>  $query
     */
    #[Scope]
    protected function approved(Builder $query): void
    {
        $query->where('status', 'approved');
    }
}
