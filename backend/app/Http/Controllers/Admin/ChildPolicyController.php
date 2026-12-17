<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ChildPolicyRequest;
use App\Models\Building;
use App\Services\ChildPolicyService;
use Illuminate\Http\RedirectResponse;

/**
 * Children policy of accommodations, for all their rooms. Trips, packages and rooms save theirs with the product (SavesPricing).
 */
class ChildPolicyController extends Controller
{
    public function __construct(private readonly ChildPolicyService $policies) {}

    public function updateBuilding(ChildPolicyRequest $request, Building $building): RedirectResponse
    {
        $this->policies->save($building, $request->toData());

        return redirect()->to(route('admin.buildings.edit', $building).'#children-policy')->with('success', 'Children policy saved.');
    }
}
