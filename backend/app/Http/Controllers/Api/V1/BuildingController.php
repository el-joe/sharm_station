<?php

namespace App\Http\Controllers\Api\V1;

use App\DTOs\Building\BuildingFilterData;
use App\Http\Requests\Api\BuildingIndexRequest;
use App\Http\Resources\V1\BuildingListingResource;
use App\Http\Resources\V1\BuildingResource;
use App\Services\BuildingListingService;
use App\Services\BuildingService;
use App\Services\SlugRedirectService;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class BuildingController extends ApiController
{
    public function __construct(private readonly BuildingService $buildings) {}

    /**
     * Properties of the Accommodation page, each with its matching rooms grouped into a price list. With dates or
     * guests, buildings with no bookable room go last (or are left out with only_available=1).
     */
    public function index(BuildingIndexRequest $request, BuildingListingService $listing): AnonymousResourceCollection
    {
        return BuildingListingResource::collection($listing->paginate(BuildingFilterData::fromRequest($request)));
    }

    public function show(string $slug, SlugRedirectService $redirects): BuildingResource
    {
        $building = $this->buildings->findPublishedBySlug($slug);
        if ($building === null) {
            throw $redirects->notFound('building', $slug, 'Building not found.');
        }

        return new BuildingResource($building);
    }
}
