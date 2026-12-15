<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Requests\Api\RoutePathRequest;
use App\Services\RouteGeometryService;
use Illuminate\Http\JsonResponse;

class RoutePathController extends ApiController
{
    public function __construct(private readonly RouteGeometryService $routes) {}

    /**
     * GET /route?points=27.91,34.33;27.95,34.26 → the driving path through the points ({data: null} when none is found).
     */
    public function __invoke(RoutePathRequest $request): JsonResponse
    {
        return response()->json(['data' => $this->routes->drive($request->points())])
            ->header('Cache-Control', 'public, max-age=86400');
    }
}
