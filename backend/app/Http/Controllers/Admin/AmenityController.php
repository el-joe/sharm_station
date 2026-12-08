<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\AmenityRequest;
use App\Models\Amenity;
use App\Models\Building;
use App\Models\Room;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\View\View;

/**
 * Amenities of buildings and rooms: name, icon shown on the website, order and visibility.
 */
class AmenityController extends Controller
{
    public function index(Request $request): View
    {
        $amenities = Amenity::query()->orderBy('sort')->orderBy('id')->get();
        $usage = $this->usage();
        $selected = $request->query('new') !== null
            ? new Amenity(['is_active' => true, 'icon' => 'check', 'category' => 'general', 'sort' => (int) $amenities->max('sort') + 1])
            : ($amenities->firstWhere('id', (int) $request->query('amenity')) ?? $amenities->first() ?? new Amenity(['is_active' => true, 'icon' => 'check']));

        return view('admin.amenities.index', ['amenities' => $amenities, 'selected' => $selected, 'usage' => $usage, 'icons' => Amenity::ICONS, 'categories' => Amenity::CATEGORIES]);
    }

    public function store(AmenityRequest $request): RedirectResponse
    {
        $base = Str::slug((string) $request->input('name.en'), '_') ?: 'amenity';
        $code = $base;
        for ($i = 2; Amenity::query()->where('code', $code)->exists(); $i++) {
            $code = "{$base}_{$i}";
        }

        $amenity = Amenity::query()->create(['code' => $code, ...$this->attributes($request)]);

        return redirect()->route('admin.amenities.index', ['amenity' => $amenity->id])->with('success', "Amenity “{$amenity->name}” created.");
    }

    public function update(AmenityRequest $request, Amenity $amenity): RedirectResponse
    {
        $amenity->update($this->attributes($request));

        return redirect()->route('admin.amenities.index', ['amenity' => $amenity->id])->with('success', "Amenity “{$amenity->name}” saved.");
    }

    /**
     * Deleting also removes the amenity from every building and room that lists it.
     */
    public function destroy(Amenity $amenity): RedirectResponse
    {
        $name = (string) $amenity->name;

        DB::transaction(function () use ($amenity): void {
            foreach ([Building::class, Room::class] as $model) {
                $model::query()->whereJsonContains('amenities', $amenity->code)->each(function ($record) use ($amenity): void {
                    $record->update(['amenities' => array_values(array_diff($record->amenities ?? [], [$amenity->code]))]);
                });
            }
            $amenity->delete();
        });

        return redirect()->route('admin.amenities.index')->with('success', "Amenity “{$name}” deleted.");
    }

    /**
     * @return array<string, mixed>
     */
    private function attributes(AmenityRequest $request): array
    {
        $validated = $request->validated();

        return [
            'name' => array_filter($validated['name'], fn (?string $value): bool => filled($value)),
            'icon' => $validated['icon'],
            'category' => $validated['category'],
            'is_featured' => $request->boolean('is_featured'),
            'sort' => (int) ($validated['sort'] ?? 0),
            'is_active' => $request->boolean('is_active'),
        ];
    }

    /**
     * How many buildings and rooms list each code.
     *
     * @return array<string, int>
     */
    private function usage(): array
    {
        $counts = [];
        foreach ([Building::query()->pluck('amenities'), Room::query()->pluck('amenities')] as $lists) {
            foreach ($lists as $codes) {
                foreach ((array) $codes as $code) {
                    $counts[$code] = ($counts[$code] ?? 0) + 1;
                }
            }
        }

        return $counts;
    }
}
