<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\TripCategoryRequest;
use App\Models\Trip;
use App\Models\TripCategory;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\View\View;

/**
 * Trip categories: name, order and visibility. Trips pick one in their Basics tab.
 */
class TripCategoryController extends Controller
{
    public function index(Request $request): View
    {
        $categories = TripCategory::query()->orderBy('sort')->orderBy('id')->get();
        $selected = $request->query('new') !== null
            ? new TripCategory(['is_active' => true, 'sort' => (int) $categories->max('sort') + 1])
            : ($categories->firstWhere('id', (int) $request->query('category')) ?? $categories->first() ?? new TripCategory(['is_active' => true]));

        return view('admin.trip-categories.index', [
            'categories' => $categories,
            'selected' => $selected,
            'usage' => Trip::query()->whereNotNull('category')->selectRaw('category, count(*) as total')->groupBy('category')->pluck('total', 'category')->all(),
        ]);
    }

    public function store(TripCategoryRequest $request): RedirectResponse
    {
        $base = Str::slug((string) $request->input('name.en'), '_') ?: 'category';
        $code = $base;
        for ($i = 2; TripCategory::query()->where('code', $code)->exists(); $i++) {
            $code = "{$base}_{$i}";
        }

        $category = TripCategory::query()->create(['code' => $code, ...$this->attributes($request)]);

        return redirect()->route('admin.trip-categories.index', ['category' => $category->id])->with('success', "Category “{$category->name}” created.");
    }

    public function update(TripCategoryRequest $request, TripCategory $tripCategory): RedirectResponse
    {
        $tripCategory->update($this->attributes($request));

        return redirect()->route('admin.trip-categories.index', ['category' => $tripCategory->id])->with('success', "Category “{$tripCategory->name}” saved.");
    }

    /**
     * Deleting leaves its trips without a category.
     */
    public function destroy(TripCategory $tripCategory): RedirectResponse
    {
        $name = (string) $tripCategory->name;

        DB::transaction(function () use ($tripCategory): void {
            Trip::query()->where('category', $tripCategory->code)->each(fn (Trip $trip) => $trip->update(['category' => null]));
            $tripCategory->delete();
        });

        return redirect()->route('admin.trip-categories.index')->with('success', "Category “{$name}” deleted.");
    }

    /**
     * @return array<string, mixed>
     */
    private function attributes(TripCategoryRequest $request): array
    {
        $validated = $request->validated();

        return [
            'name' => array_filter($validated['name'], fn (?string $value): bool => filled($value)),
            'sort' => (int) ($validated['sort'] ?? 0),
            'is_active' => $request->boolean('is_active'),
        ];
    }
}
