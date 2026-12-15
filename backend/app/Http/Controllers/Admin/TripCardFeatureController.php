<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\TripCardFeatureRequest;
use App\Models\Amenity;
use App\Models\Trip;
use App\Models\TripCardFeature;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\View\View;

/**
 * Trip card features ("what's included" chips on trip cards): name, icon, order and visibility.
 */
class TripCardFeatureController extends Controller
{
    public function index(Request $request): View
    {
        $features = TripCardFeature::query()->orderBy('sort')->orderBy('id')->get();
        $usage = $this->usage();
        $selected = $request->query('new') !== null
            ? new TripCardFeature(['is_active' => true, 'icon' => 'check', 'sort' => (int) $features->max('sort') + 1])
            : ($features->firstWhere('id', (int) $request->query('feature')) ?? $features->first() ?? new TripCardFeature(['is_active' => true, 'icon' => 'check']));

        return view('admin.trip-card-features.index', ['features' => $features, 'selected' => $selected, 'usage' => $usage, 'icons' => Amenity::ICONS]);
    }

    public function store(TripCardFeatureRequest $request): RedirectResponse
    {
        $base = Str::slug((string) $request->input('name.en'), '_') ?: 'feature';
        $code = $base;
        for ($i = 2; TripCardFeature::query()->where('code', $code)->exists(); $i++) {
            $code = "{$base}_{$i}";
        }

        $feature = TripCardFeature::query()->create(['code' => $code, ...$this->attributes($request)]);

        return redirect()->route('admin.trip-card-features.index', ['feature' => $feature->id])->with('success', "Card feature “{$feature->name}” created.");
    }

    public function update(TripCardFeatureRequest $request, TripCardFeature $tripCardFeature): RedirectResponse
    {
        $tripCardFeature->update($this->attributes($request));

        return redirect()->route('admin.trip-card-features.index', ['feature' => $tripCardFeature->id])->with('success', "Card feature “{$tripCardFeature->name}” saved.");
    }

    /**
     * Deleting also removes the feature from every trip that shows it.
     */
    public function destroy(TripCardFeature $tripCardFeature): RedirectResponse
    {
        $name = (string) $tripCardFeature->name;

        DB::transaction(function () use ($tripCardFeature): void {
            Trip::query()->whereJsonContains('card_features', $tripCardFeature->code)->each(function (Trip $trip) use ($tripCardFeature): void {
                $trip->update(['card_features' => array_values(array_diff($trip->card_features ?? [], [$tripCardFeature->code])) ?: null]);
            });
            $tripCardFeature->delete();
        });

        return redirect()->route('admin.trip-card-features.index')->with('success', "Card feature “{$name}” deleted.");
    }

    /**
     * @return array<string, mixed>
     */
    private function attributes(TripCardFeatureRequest $request): array
    {
        $validated = $request->validated();

        return [
            'name' => array_filter($validated['name'], fn (?string $value): bool => filled($value)),
            'icon' => $validated['icon'],
            'sort' => (int) ($validated['sort'] ?? 0),
            'is_active' => $request->boolean('is_active'),
        ];
    }

    /**
     * How many trips show each code.
     *
     * @return array<string, int>
     */
    private function usage(): array
    {
        $counts = [];
        foreach (Trip::query()->pluck('card_features') as $codes) {
            foreach ((array) $codes as $code) {
                $counts[$code] = ($counts[$code] ?? 0) + 1;
            }
        }

        return $counts;
    }
}
