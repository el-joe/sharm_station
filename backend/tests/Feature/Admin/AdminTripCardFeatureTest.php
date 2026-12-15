<?php

use App\Models\TripCardFeature;

beforeEach(function () {
    $this->withoutVite();
    $this->admin = staffUser();
});

test('the card features list shows the seeded features with their icons', function () {
    $this->actingAs($this->admin)->get(route('admin.trip-card-features.index'))->assertOk()
        ->assertSee('Hotel pickup')->assertSee('Entry fees included');
});

test('a card feature is created with a code from its name, edited and offered in the trip form', function () {
    $this->actingAs($this->admin)->post(route('admin.trip-card-features.store'), [
        'name' => ['en' => 'Quad biking', 'it' => 'Quad'], 'icon' => 'compass', 'sort' => 20, 'is_active' => '1',
    ])->assertSessionHasNoErrors();

    $feature = TripCardFeature::query()->where('code', 'quad_biking')->firstOrFail();
    expect($feature->icon)->toBe('compass')->and(TripCardFeature::options())->toHaveKey('quad_biking');

    $this->actingAs($this->admin)->put(route('admin.trip-card-features.update', $feature), ['name' => ['en' => 'Quad bike'], 'icon' => 'nope'])
        ->assertSessionHasErrors('icon');
});

test('hidden features are not served and deleting a feature removes it from trips', function () {
    $trip = snorkellingTrip(['card_features' => ['snorkeling', 'boat_trip']]);
    TripCardFeature::query()->where('code', 'boat_trip')->update(['is_active' => false]);

    expect(TripCardFeature::present($trip->card_features))->toBe([['code' => 'snorkeling', 'label' => 'Snorkeling', 'icon' => 'fish']]);

    $this->actingAs($this->admin)->delete(route('admin.trip-card-features.destroy', TripCardFeature::query()->where('code', 'snorkeling')->first()))->assertRedirect();

    expect($trip->fresh()->card_features)->toBe(['boat_trip']);
});
