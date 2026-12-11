<?php

namespace App\Services;

use App\Models\MealPlan;
use App\Repositories\Contracts\MealPlanRepositoryInterface;
use Illuminate\Database\Eloquent\Collection;

/**
 * Meal plan catalogue of the admin (Accommodation → Meal plans). Rooms offer plans with their own supplements.
 */
class MealPlanService
{
    public function __construct(private readonly MealPlanRepositoryInterface $plans) {}

    /**
     * @return Collection<int, MealPlan>
     */
    public function ordered(): Collection
    {
        return $this->plans->ordered();
    }

    public function blank(): MealPlan
    {
        return new MealPlan(['is_active' => true, 'sort' => $this->plans->nextSort()]);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function create(array $data): MealPlan
    {
        /** @var MealPlan */
        return $this->plans->create($data);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function update(MealPlan $plan, array $data): MealPlan
    {
        /** @var MealPlan */
        return $this->plans->update($plan, $data);
    }

    /**
     * Removes the plan from every room; booked rooms keep its name.
     */
    public function delete(MealPlan $plan): void
    {
        $this->plans->delete($plan);
    }
}
