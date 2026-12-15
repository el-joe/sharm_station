<?php

namespace App\Models;

use App\Models\Concerns\HasTranslations;
use Database\Factories\ChildPolicyFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphTo;

#[Fillable(['owner_type', 'owner_id', 'children_allowed', 'min_child_age', 'adult_from_age', 'max_discounted_children', 'notes'])]
class ChildPolicy extends Model
{
    /** @use HasFactory<ChildPolicyFactory> */
    use HasFactory, HasTranslations;

    /**
     * @var list<string>
     */
    protected array $translatable = ['notes'];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'children_allowed' => 'boolean',
            'min_child_age' => 'integer',
            'adult_from_age' => 'integer',
            'max_discounted_children' => 'integer',
        ];
    }

    /**
     * @return MorphTo<Model, $this>
     */
    public function owner(): MorphTo
    {
        return $this->morphTo();
    }

    /**
     * @return HasMany<ChildAgeBand, $this>
     */
    public function bands(): HasMany
    {
        return $this->hasMany(ChildAgeBand::class)->orderBy('min_age');
    }

    /**
     * The age range for a child: one for this child number (1 = oldest child) wins over one for every child.
     */
    public function bandForAge(int $age, ?int $position = null): ?ChildAgeBand
    {
        $matching = $this->bands->filter(fn (ChildAgeBand $band): bool => $age >= $band->min_age && $age <= $band->max_age);
        $band = ($position !== null ? $matching->firstWhere('child_position', $position) : null)
            ?? $matching->first(fn (ChildAgeBand $band): bool => $band->child_position === null);

        return $band?->setRelation('policy', $this);
    }

    /**
     * Child numbers of the children of a room or party (keys of $ages): only ages below "adult from" count as children.
     *
     * @param  array<int, int>  $ages
     * @return array<int, int>
     */
    public function positionsFor(array $ages): array
    {
        return self::childPositions(array_filter($ages, fn (int $age): bool => $age < $this->adult_from_age));
    }

    /**
     * Child number of each child (same keys as $ages): 1 for the oldest, 2 for the next... Equal ages keep their order.
     *
     * @param  array<int, int>  $ages
     * @return array<int, int>
     */
    public static function childPositions(array $ages): array
    {
        $order = array_keys($ages);
        usort($order, fn (int $a, int $b): int => [$ages[$b], $a] <=> [$ages[$a], $b]);

        return $order === [] ? [] : array_combine($order, range(1, count($order)));
    }
}
