<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Driving route through points in order, for the website's free map. Results are cached for good (roads rarely move),
 * so each trip or transfer route reaches the routing server once.
 */
class RouteGeometryService
{
    /**
     * @param  list<array{0: float, 1: float}>  $points  [lat, lng] in order
     * @return array{path: list<array{0: float, 1: float}>, distance_m: int, duration_s: int}|null null when no route was found
     */
    public function drive(array $points): ?array
    {
        $rounded = array_map(fn (array $p): array => [round($p[0], 5), round($p[1], 5)], $points);
        $key = 'route-geometry:'.md5((string) json_encode($rounded));

        if (($cached = Cache::get($key)) !== null) {
            return $cached;
        }

        $route = $this->fetch($rounded);

        if ($route !== null) {
            Cache::forever($key, $route);
        }

        return $route;
    }

    /**
     * @param  list<array{0: float, 1: float}>  $points
     * @return array{path: list<array{0: float, 1: float}>, distance_m: int, duration_s: int}|null
     */
    private function fetch(array $points): ?array
    {
        $coordinates = implode(';', array_map(fn (array $p): string => $p[1].','.$p[0], $points));

        try {
            $response = Http::timeout(config('services.routing.timeout'))
                ->acceptJson()
                ->get(rtrim((string) config('services.routing.url'), '/')."/route/v1/driving/{$coordinates}", ['overview' => 'full', 'geometries' => 'geojson']);
        } catch (Throwable $e) {
            Log::warning('Route geometry request failed', ['error' => $e->getMessage()]);

            return null;
        }

        $route = $response->json('routes.0');

        if (! $response->successful() || $response->json('code') !== 'Ok' || ! is_array($route['geometry']['coordinates'] ?? null)) {
            return null;
        }

        return [
            // GeoJSON is [lng, lat]; the map wants [lat, lng].
            'path' => array_map(fn (array $c): array => [(float) $c[1], (float) $c[0]], $route['geometry']['coordinates']),
            'distance_m' => (int) round((float) ($route['distance'] ?? 0)),
            'duration_s' => (int) round((float) ($route['duration'] ?? 0)),
        ];
    }
}
