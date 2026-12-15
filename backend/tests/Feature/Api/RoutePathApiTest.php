<?php

use Illuminate\Support\Facades\Http;

test('the route endpoint returns the driving path as lat/lng and asks the routing server once per route', function () {
    Http::fake(['router.project-osrm.org/*' => Http::response([
        'code' => 'Ok',
        'routes' => [['distance' => 12034.4, 'duration' => 1560.2, 'geometry' => ['coordinates' => [[34.33, 27.9158], [34.30, 27.93], [34.2689, 27.9581]]]]],
    ])]);

    foreach ([1, 2] as $call) {
        $this->getJson('/api/v1/route?points=27.9158,34.33;27.9581,34.2689')
            ->assertOk()
            ->assertJsonPath('data.path.0', [27.9158, 34.33])
            ->assertJsonPath('data.path.2', [27.9581, 34.2689])
            ->assertJsonPath('data.distance_m', 12034)
            ->assertJsonPath('data.duration_s', 1560);
    }

    Http::assertSentCount(1);
    Http::assertSent(fn ($request): bool => str_contains($request->url(), '/route/v1/driving/34.33,27.9158;34.2689,27.9581'));
});

test('the route endpoint returns null when the routing server fails, and rejects bad points', function () {
    Http::fake(['router.project-osrm.org/*' => Http::response(['code' => 'NoRoute'], 400)]);

    $this->getJson('/api/v1/route?points=27.9,34.3;27.95,34.26')->assertOk()->assertJsonPath('data', null);
    $this->getJson('/api/v1/route?points=27.9,34.3')->assertUnprocessable();
    $this->getJson('/api/v1/route?points=95.1,34.3;27.95,34.26')->assertUnprocessable();
    $this->getJson('/api/v1/route?points='.implode(';', array_fill(0, 13, '27.9,34.3')))->assertUnprocessable();
});
