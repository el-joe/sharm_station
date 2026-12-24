<?php

use App\Models\TripCategory;

beforeEach(function () {
    $this->withoutVite();
    $this->admin = staffUser();
});

test('a category is created with a code from its name and offered in the trip form', function () {
    $this->actingAs($this->admin)->post(route('admin.trip-categories.store'), ['name' => ['en' => 'Sea trips', 'it' => 'Gite in mare'], 'is_active' => '1'])
        ->assertSessionHasNoErrors();

    expect(TripCategory::options())->toBe(['sea_trips' => 'Sea trips']);

    $this->actingAs($this->admin)->get(route('admin.trips.edit', snorkellingTrip()))->assertOk()->assertSee('value="sea_trips"', false);
    $this->actingAs($this->admin)->get(route('admin.trip-categories.index'))->assertOk()->assertSee('Sea trips');
});

test('a category needs an English name', function () {
    $this->actingAs($this->admin)->post(route('admin.trip-categories.store'), ['name' => ['it' => 'Mare']])->assertSessionHasErrors('name.en');
});

test('deleting a category leaves its trips without one', function () {
    $category = TripCategory::query()->create(['code' => 'marine', 'name' => ['en' => 'Marine']]);
    $trip = snorkellingTrip(['category' => 'marine']);

    $this->actingAs($this->admin)->delete(route('admin.trip-categories.destroy', $category))->assertRedirect();

    expect($trip->fresh()->category)->toBeNull()->and(TripCategory::query()->count())->toBe(0);
});
