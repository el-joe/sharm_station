<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\MealPlanRequest;
use App\Models\MealPlan;
use App\Services\MealPlanService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\View\View;

/**
 * Meal plans (board types) guests can choose for a room; each room sets its supplements in its Pricing tab.
 */
class MealPlanController extends Controller
{
    public function __construct(private readonly MealPlanService $plans) {}

    public function index(Request $request): View
    {
        $plans = $this->plans->ordered();
        $selected = $request->query('new') !== null
            ? $this->plans->blank()
            : ($plans->firstWhere('id', (int) $request->query('plan')) ?? $plans->first() ?? $this->plans->blank());

        return view('admin.meal-plans.index', ['plans' => $plans, 'selected' => $selected]);
    }

    public function store(MealPlanRequest $request): RedirectResponse
    {
        $plan = $this->plans->create($request->payload());

        return redirect()->route('admin.meal-plans.index', ['plan' => $plan->id])->with('success', "Meal plan “{$plan->name}” created. Offer it in each room’s Pricing tab.");
    }

    public function update(MealPlanRequest $request, MealPlan $mealPlan): RedirectResponse
    {
        $this->plans->update($mealPlan, $request->payload());

        return redirect()->route('admin.meal-plans.index', ['plan' => $mealPlan->id])->with('success', "Meal plan “{$mealPlan->name}” saved.");
    }

    public function destroy(MealPlan $mealPlan): RedirectResponse
    {
        $name = (string) $mealPlan->name;
        $this->plans->delete($mealPlan);

        return redirect()->route('admin.meal-plans.index')->with('success', "Meal plan “{$name}” deleted.");
    }
}
