<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ChildPolicyRequest;
use App\Models\Building;
use App\Models\Package;
use App\Models\Room;
use App\Models\Trip;
use App\Services\ChildPolicyService;
use Illuminate\Http\RedirectResponse;

/**
 * Children policy (price per child age range) of trips, Nile trips, packages, accommodations and rooms.
 */
class ChildPolicyController extends Controller
{
    public function __construct(private readonly ChildPolicyService $policies) {}

    public function updateTrip(ChildPolicyRequest $request, Trip $trip): RedirectResponse
    {
        $this->policies->save($trip, $request->toData());

        return redirect()->to(route('admin.trips.edit', $trip).'#tab-children')->with('success', 'Children policy saved.');
    }

    public function updatePackage(ChildPolicyRequest $request, Package $package): RedirectResponse
    {
        $this->policies->save($package, $request->toData());

        return redirect()->to(route('admin.packages.edit', $package).'#tab-children')->with('success', 'Children policy saved.');
    }

    public function updateBuilding(ChildPolicyRequest $request, Building $building): RedirectResponse
    {
        $this->policies->save($building, $request->toData());

        return redirect()->to(route('admin.buildings.edit', $building).'#children-policy')->with('success', 'Children policy saved.');
    }

    public function updateRoom(ChildPolicyRequest $request, Room $room): RedirectResponse
    {
        $this->policies->save($room, $request->toData());

        return redirect()->to(route('admin.rooms.edit', $room).'#children-policy')->with('success', 'Children policy saved.');
    }

    public function destroyRoom(Room $room): RedirectResponse
    {
        $this->policies->remove($room);

        return redirect()->to(route('admin.rooms.edit', $room).'#children-policy')->with('success', 'The room now uses its accommodation\'s children policy.');
    }
}
