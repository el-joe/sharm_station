<?php

namespace App\Models;

use App\Enums\OfferTheme;
use App\Models\Concerns\HasTranslations;
use App\Models\Concerns\LogsActivity;
use Database\Factories\OfferFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/** "Offers for you" card on the home page. */
#[Fillable(['title', 'subtitle', 'cta_label', 'link', 'theme', 'badge', 'image', 'starts_on', 'ends_on', 'sort', 'is_active'])]
class Offer extends Model
{
    /** @use HasFactory<OfferFactory> */
    use HasFactory, HasTranslations, LogsActivity;

    /**
     * @var list<string>
     */
    protected array $translatable = ['title', 'subtitle', 'cta_label'];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'theme' => OfferTheme::class,
            'starts_on' => 'date',
            'ends_on' => 'date',
            'is_active' => 'boolean',
        ];
    }

    /**
     * @param  Builder<self>  $query
     */
    #[Scope]
    protected function ordered(Builder $query): void
    {
        $query->orderBy('sort')->orderBy('id');
    }

    /**
     * Active offers whose date window includes today.
     *
     * @param  Builder<self>  $query
     */
    #[Scope]
    protected function live(Builder $query): void
    {
        $today = Carbon::today()->toDateString();
        $query->where('is_active', true)
            ->where(fn (Builder $q) => $q->whereNull('starts_on')->orWhereDate('starts_on', '<=', $today))
            ->where(fn (Builder $q) => $q->whereNull('ends_on')->orWhereDate('ends_on', '>=', $today));
    }

    /** Admin list status: inactive, scheduled (starts later), expired or active. */
    public function status(): string
    {
        $today = Carbon::today();

        return match (true) {
            ! $this->is_active => 'inactive',
            $this->starts_on !== null && $this->starts_on->gt($today) => 'scheduled',
            $this->ends_on !== null && $this->ends_on->lt($today) => 'expired',
            default => 'active',
        };
    }
}
