<?php

use App\Enums\DiscountType;
use App\Enums\UserRole;
use App\Models\Building;
use App\Models\ChildPolicy;
use App\Models\Package;
use App\Models\Room;

beforeEach(function () {
    $this->withoutVite();
    $this->admin = staffUser();
});

function childPolicyPayload(array $overrides = []): array
{
    return [
        'children_allowed' => '1',
        'adult_from_age' => 12,
        'max_discounted_children' => 2,
        'notes' => ['en' => 'Cots on request', 'it' => 'Culle su richiesta'],
        'bands' => [
            ['min_age' => 4, 'max_age' => 8, 'discount_type' => 'fixed_price', 'discount_value' => 20],
            ['min_age' => 0, 'max_age' => 3, 'discount_type' => 'free', 'discount_value' => null],
        ],
        ...$overrides,
    ];
}

test('a trip children policy is saved with its age ranges in age order', function () {
    $trip = snorkellingTrip();

    $this->actingAs($this->admin)->put(route('admin.trips.child-policy.update', $trip), childPolicyPayload())
        ->assertRedirect(route('admin.trips.edit', $trip).'#tab-children')->assertSessionHasNoErrors();

    $policy = $trip->fresh()->childPolicy->load('bands');
    expect($policy->adult_from_age)->toBe(12)
        ->and($policy->max_discounted_children)->toBe(2)
        ->and($policy->getTranslations('notes'))->toBe(['en' => 'Cots on request', 'it' => 'Culle su richiesta'])
        ->and($policy->bands->map(fn ($band) => [$band->min_age, $band->max_age, $band->discount_type, (float) $band->discount_value])->all())->toBe([
            [0, 3, DiscountType::Free, 0.0],
            [4, 8, DiscountType::FixedPrice, 20.0],
        ]);

    $this->actingAs($this->admin)->get(route('admin.trips.edit', $trip))->assertOk()->assertSee('Save children policy');
});

test('saving again replaces the age ranges instead of adding to them', function () {
    $trip = snorkellingTrip();
    $this->actingAs($this->admin)->put(route('admin.trips.child-policy.update', $trip), childPolicyPayload());
    $this->actingAs($this->admin)->put(route('admin.trips.child-policy.update', $trip), childPolicyPayload(['bands' => [
        ['min_age' => 0, 'max_age' => 5, 'discount_type' => 'percent', 'discount_value' => 50],
    ]]));

    expect(ChildPolicy::query()->where('owner_type', 'trip')->where('owner_id', $trip->id)->count())->toBe(1)
        ->and($trip->fresh()->childPolicy->bands)->toHaveCount(1);
});

test('overlapping ranges, ranges reaching the adult age and missing prices are rejected', function () {
    $trip = snorkellingTrip();

    $this->actingAs($this->admin)->put(route('admin.trips.child-policy.update', $trip), childPolicyPayload(['bands' => [
        ['min_age' => 0, 'max_age' => 5, 'discount_type' => 'free'],
        ['min_age' => 5, 'max_age' => 12, 'discount_type' => 'fixed_price', 'discount_value' => ''],
        ['min_age' => 3, 'max_age' => 4, 'discount_type' => 'percent', 'discount_value' => 150],
    ]]))->assertSessionHasErrors(['bands.1.discount_value', 'bands.1.max_age', 'bands.2.discount_value']);
});

test('accommodations, rooms and packages get their own policy; a room can fall back to its accommodation', function () {
    $room = Room::factory()->create();
    $building = $room->building;
    $package = Package::factory()->create();

    $this->actingAs($this->admin)->put(route('admin.buildings.child-policy.update', $building), childPolicyPayload())->assertSessionHasNoErrors();
    $this->actingAs($this->admin)->put(route('admin.packages.child-policy.update', $package), childPolicyPayload())->assertSessionHasNoErrors();
    $this->actingAs($this->admin)->put(route('admin.rooms.child-policy.update', $room), childPolicyPayload(['adult_from_age' => 9, 'bands' => []]))->assertSessionHasNoErrors();

    expect($building->fresh()->childPolicy->bands)->toHaveCount(2)
        ->and($package->fresh()->childPolicy)->not->toBeNull()
        ->and($room->fresh()->childPolicy->adult_from_age)->toBe(9);

    $this->actingAs($this->admin)->get(route('admin.buildings.edit', $building))->assertOk()->assertSee('Children policy');
    $this->actingAs($this->admin)->get(route('admin.rooms.edit', $room))->assertOk()->assertSee('Use the accommodation');
    $this->actingAs($this->admin)->get(route('admin.packages.edit', $package))->assertOk()->assertSee('Save children policy');

    $this->actingAs($this->admin)->delete(route('admin.rooms.child-policy.destroy', $room))->assertSessionHasNoErrors();
    expect($room->fresh()->childPolicy)->toBeNull()
        ->and(Building::find($building->id)->childPolicy)->not->toBeNull();
});

test('editors cannot change a children policy', function () {
    $this->actingAs(staffUser(UserRole::Editor))->put(route('admin.trips.child-policy.update', snorkellingTrip()), childPolicyPayload())->assertForbidden();
});

test('age ranges may overlap when they are for different child numbers', function () {
    $trip = snorkellingTrip();

    $this->actingAs($this->admin)->put(route('admin.trips.child-policy.update', $trip), childPolicyPayload(['bands' => [
        ['child_position' => 1, 'min_age' => 0, 'max_age' => 11, 'discount_type' => 'free'],
        ['child_position' => 2, 'min_age' => 6, 'max_age' => 11, 'discount_type' => 'percent', 'discount_value' => 50],
        ['child_position' => 2, 'min_age' => 0, 'max_age' => 5, 'discount_type' => 'free'],
    ]]))->assertSessionHasNoErrors();

    expect($trip->fresh()->childPolicy->bands->pluck('child_position')->sort()->values()->all())->toBe([1, 2, 2]);

    $this->actingAs($this->admin)->put(route('admin.trips.child-policy.update', $trip), childPolicyPayload(['bands' => [
        ['child_position' => 2, 'min_age' => 0, 'max_age' => 8, 'discount_type' => 'free'],
        ['child_position' => 2, 'min_age' => 6, 'max_age' => 11, 'discount_type' => 'percent', 'discount_value' => 50],
    ]]))->assertSessionHasErrors('bands.1.min_age');
});
