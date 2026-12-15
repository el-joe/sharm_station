<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ReviewRequest;
use App\Models\Building;
use App\Models\Package;
use App\Models\Review;
use App\Models\TransferHub;
use App\Models\Trip;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\View\View;

/**
 * Guest reviews of trips, packages, accommodations and transfers: approve or reject clients' reviews, add and edit reviews.
 */
class ReviewController extends Controller
{
    public function index(Request $request): View
    {
        $status = $request->query('status');
        $reviews = Review::query()->with('reviewable')
            ->when(isset(Review::STATUSES[$status]), fn ($query) => $query->where('status', $status))
            ->latest('id')->paginate(25)->withQueryString();
        $selected = $request->query('new') !== null
            ? new Review(['status' => 'approved', 'locale' => 'en', 'rating' => 5])
            : Review::query()->find((int) $request->query('review'));

        return view('admin.reviews.index', [
            'reviews' => $reviews,
            'selected' => $selected,
            'status' => $status,
            'counts' => Review::query()->selectRaw('status, count(*) as total')->groupBy('status')->pluck('total', 'status')->all(),
            'products' => $this->productOptions(),
        ]);
    }

    public function store(ReviewRequest $request): RedirectResponse
    {
        $review = Review::query()->create([...$request->reviewAttributes(), 'source' => Review::SOURCE_ADMIN]);

        return redirect()->route('admin.reviews.index', ['review' => $review->id])->with('success', 'Review added.');
    }

    public function update(ReviewRequest $request, Review $review): RedirectResponse
    {
        $review->update($request->reviewAttributes());

        return redirect()->route('admin.reviews.index', ['review' => $review->id])->with('success', 'Review saved.');
    }

    public function status(Request $request, Review $review): RedirectResponse
    {
        $review->update($request->validate(['status' => ['required', Rule::in(array_keys(Review::STATUSES))]]));

        return back()->with('success', 'Review '.$review->status.'.');
    }

    public function destroy(Review $review): RedirectResponse
    {
        $review->delete();

        return redirect()->route('admin.reviews.index')->with('success', 'Review deleted.');
    }

    /**
     * Every reviewable product, grouped by type: "type:id" => name.
     *
     * @return array<string, array<string, string>>
     */
    private function productOptions(): array
    {
        $options = [];

        foreach (['trip' => Trip::class, 'package' => Package::class, 'building' => Building::class, 'transfer_hub' => TransferHub::class] as $type => $class) {
            $label = Review::REVIEWABLE_TYPES[$type];
            foreach ($class::query()->orderBy('id')->get() as $product) {
                $options[$label]["{$type}:{$product->id}"] = (string) ($product->getAttribute('title') ?? $product->getAttribute('name'));
            }
        }

        return $options;
    }
}
