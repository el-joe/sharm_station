<?php

namespace App\Repositories\Eloquent;

use App\Models\MealPlan;
use App\Repositories\Contracts\MealPlanRepositoryInterface;
use Illuminate\Database\Eloquent\Collection;

/**
 * @extends BaseRepository<MealPlan>
 */
class MealPlanRepository extends BaseRepository implements MealPlanRepositoryInterface
{
    protected function model(): string
    {
        return MealPlan::class;
    }

    public function ordered(): Collection
    {
        return $this->query()->withCount('roomPlans')->orderBy('sort')->orderBy('id')->get();
    }

    public function active(): Collection
    {
        return $this->query()->active()->orderBy('sort')->orderBy('id')->get();
    }

    public function codeExists(string $code, ?int $ignoreId = null): bool
    {
        return $this->query()->where('code', $code)->when($ignoreId, fn ($query, int $id) => $query->whereKeyNot($id))->exists();
    }

    public function nextSort(): int
    {
        return (int) $this->query()->max('sort') + 1;
    }
}
