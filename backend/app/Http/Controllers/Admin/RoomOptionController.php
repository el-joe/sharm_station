<?php

namespace App\Http\Controllers\Admin;

use App\DTOs\Room\RoomOptionData;
use App\Enums\RoomPricePeriod;
use App\Enums\RoomPricingMode;
use App\Http\Controllers\Concerns\SavesPricing;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\RoomOptionRequest;
use App\Models\RoomOption;
use App\Models\Trip;
use App\Services\PriceMatrixService;
use App\Services\RoomOptionService;
use Illuminate\Http\RedirectResponse;
use Illuminate\View\View;

/**
 * Cabins of Nile trips (SRS 7.1), with their price matrix.
 */
class RoomOptionController extends Controller
{
    use SavesPricing;

    public function __construct(
        private readonly RoomOptionService $options,
        private readonly PriceMatrixService $matrix,
    ) {}

    public function trip(Trip $trip): View
    {
        return $this->index($trip);
    }

    public function storeForTrip(RoomOptionRequest $request, Trip $trip): RedirectResponse
    {
        return $this->store($request, $trip);
    }

    public function edit(RoomOption $roomOption): View
    {
        $owner = $roomOption->owner;

        return view('admin.room-options.edit', [
            'option' => $roomOption,
            'owner' => $owner,
            'indexUrl' => $this->indexUrl($owner),
            'matrix' => $this->matrix->editorData($roomOption),
        ]);
    }

    public function update(RoomOptionRequest $request, RoomOption $roomOption): RedirectResponse
    {
        $this->saveWithPricing($request, fn (): RoomOption => $this->options->update($roomOption, RoomOptionData::fromRequest($request)));

        return redirect()->route('admin.room-options.edit', $roomOption)->with('success', 'Room saved.');
    }

    public function destroy(RoomOption $roomOption): RedirectResponse
    {
        $url = $this->indexUrl($roomOption->owner);
        $this->options->delete($roomOption);

        return redirect()->to($url)->with('success', 'Room removed.');
    }

    private function index(Trip $owner): View
    {
        return view('admin.room-options.index', [
            'owner' => $owner,
            'supported' => $this->options->supports($owner),
            'options' => $this->options->forOwner($owner),
            'storeUrl' => route('admin.trips.room-options.store', $owner),
            'editUrl' => route('admin.trips.edit', $owner),
            'blank' => new RoomOption(['pricing_mode' => RoomPricingMode::PerRoom, 'price_period' => RoomPricePeriod::PerNight, 'max_adults' => 2, 'max_children' => 1, 'max_total' => 3, 'max_quantity' => 10, 'is_active' => true]),
        ]);
    }

    private function store(RoomOptionRequest $request, Trip $owner): RedirectResponse
    {
        abort_unless($this->options->supports($owner), 422, 'Cabins can only be added to Nile trips with at least one night.');
        $option = $this->options->create($owner, RoomOptionData::fromRequest($request));

        return redirect()->route('admin.room-options.edit', $option)->with('success', 'Room added. You can now set its prices per nationality group and season.');
    }

    private function indexUrl(mixed $owner): string
    {
        return route('admin.trips.room-options', $owner);
    }
}
