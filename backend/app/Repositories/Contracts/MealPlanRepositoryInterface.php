<?php

namespace App\Repositories\Contracts;

use App\Models\MealPlan;
use Illuminate\Database\Eloquent\Collection;

/**
 * @extends BaseRepositoryInterface<MealPlan>
 */
interface MealPlanRepositoryInterface extends BaseRepositoryInterface
{
    /**
     * Every plan in the catalogue order, with how many rooms offer it.
     *
     * @return Collection<int, MealPlan>
     */
    public function ordered(): Collection;

    /**
     * @return Collection<int, MealPlan>
     */
    public function active(): Collection;

    public function codeExists(string $code, ?int $ignoreId = null): bool;

    public function nextSort(): int;
}
