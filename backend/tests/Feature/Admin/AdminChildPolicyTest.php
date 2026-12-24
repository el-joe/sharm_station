<?php

use App\Enums\DiscountType;
use App\Enums\UserRole;
use App\Models\Building;
use App\Models\ChildPolicy;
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

    $this->actingAs($this->admin)->put(route('admin.trips.update', $trip), tripForm($trip, null, childPolicyPayload()))
        ->assertRedirect(route('admin.trips.edit', $trip).'#tab-pricing')->assertSessionHasNoErrors();

    $policy = $trip->fresh()->childPolicy->load('bands');
    expect($policy->adult_from_age)->toBe(12)
        ->and($policy->max_discounted_children)->toBe(2)
        ->and($policy->getTranslations('notes'))->toBe(['en' => 'Cots on request', 'it' => 'Culle su richiesta'])
        ->and($policy->bands->map(fn ($band) => [$band->min_age, $band->max_age, $band->discount_type, (float) $band->discount_value])->all())->toBe([
            [0, 3, DiscountType::Free, 0.0],
            [4, 8, DiscountType::FixedPrice, 20.0],
        ]);

    $this->actingAs($this->admin)->get(route('admin.trips.edit', $trip))->assertOk()->assertSee('Cots on request');
});

test('saving again replaces the age ranges instead of adding to them', function () {
    $trip = snorkellingTrip();
    $this->actingAs($this->admin)->put(route('admin.trips.update', $trip), tripForm($trip, null, childPolicyPayload()));
    $this->actingAs($this->admin)->put(route('admin.trips.update', $trip), tripForm($trip, null, childPolicyPayload(['bands' => [
        ['min_age' => 0, 'max_age' => 5, 'discount_type' => 'percent', 'discount_value' => 50],
    ]])));

    expect(ChildPolicy::query()->where('owner_type', 'trip')->where('owner_id', $trip->id)->count())->toBe(1)
        ->and($trip->fresh()->childPolicy->bands)->toHaveCount(1);
});

test('overlapping ranges, ranges reaching the adult age and missing prices are rejected', function () {
    $trip = snorkellingTrip();

    $this->actingAs($this->admin)->put(route('admin.trips.update', $trip), tripForm($trip, null, childPolicyPayload(['bands' => [
        ['min_age' => 0, 'max_age' => 5, 'discount_type' => 'free'],
        ['min_age' => 5, 'max_age' => 12, 'discount_type' => 'fixed_price', 'discount_value' => ''],
        ['min_age' => 3, 'max_age' => 4, 'discount_type' => 'percent', 'discount_value' => 150],
    ]])))->assertSessionHasErrors(['bands.1.discount_value', 'bands.1.max_age', 'bands.2.discount_value']);
});

test('accommodations and rooms get their own policy; a room can fall back to its accommodation', function () {
    $room = Room::factory()->create();
    $building = $room->building;
    $form = [
        ...$room->only(['building_id', 'max_adults', 'max_children', 'max_total', 'min_nights', 'base_price']),
        'name' => ['en' => 'Deluxe'], 'room_type' => $room->room_type->value, 'status' => $room->status->value, 'pricing_mode' => 'per_room',
    ];

    $this->actingAs($this->admin)->put(route('admin.buildings.child-policy.update', $building), childPolicyPayload())->assertSessionHasNoErrors();
    $this->actingAs($this->admin)->put(route('admin.rooms.update', $room), [...$form, 'own_child_policy' => 1, ...childPolicyPayload(['adult_from_age' => 9, 'bands' => []])])->assertSessionHasNoErrors();

    expect($building->fresh()->childPolicy->bands)->toHaveCount(2)
        ->and($room->fresh()->childPolicy->adult_from_age)->toBe(9);

    $this->actingAs($this->admin)->get(route('admin.buildings.edit', $building))->assertOk()->assertSee('Save children prices');
    $this->actingAs($this->admin)->get(route('admin.rooms.edit', $room))->assertOk()->assertSee('Own children prices for this room');

    $this->actingAs($this->admin)->put(route('admin.rooms.update', $room), [...$form, 'own_child_policy' => 0])->assertSessionHasNoErrors();
    expect($room->fresh()->childPolicy)->toBeNull()
        ->and(Building::find($building->id)->childPolicy)->not->toBeNull();
});

test('editors cannot change a children policy', function () {
    $this->actingAs(staffUser(UserRole::Editor))->put(route('admin.buildings.child-policy.update', Building::factory()->create()), childPolicyPayload())->assertForbidden();
});

test('age ranges may overlap when they are for different child numbers', function () {
    $trip = snorkellingTrip();

    $this->actingAs($this->admin)->put(route('admin.trips.update', $trip), tripForm($trip, null, childPolicyPayload(['bands' => [
        ['child_position' => 1, 'min_age' => 0, 'max_age' => 11, 'discount_type' => 'free'],
        ['child_position' => 2, 'min_age' => 6, 'max_age' => 11, 'discount_type' => 'percent', 'discount_value' => 50],
        ['child_position' => 2, 'min_age' => 0, 'max_age' => 5, 'discount_type' => 'free'],
    ]])))->assertSessionHasNoErrors();

    expect($trip->fresh()->childPolicy->bands->pluck('child_position')->sort()->values()->all())->toBe([1, 2, 2]);

    $this->actingAs($this->admin)->put(route('admin.trips.update', $trip), tripForm($trip, null, childPolicyPayload(['bands' => [
        ['child_position' => 2, 'min_age' => 0, 'max_age' => 8, 'discount_type' => 'free'],
        ['child_position' => 2, 'min_age' => 6, 'max_age' => 11, 'discount_type' => 'percent', 'discount_value' => 50],
    ]])))->assertSessionHasErrors('bands.1.min_age');
});

test('an age typed as 3.99 is saved as the whole years it covers and shown back as 3.99', function () {
    $trip = snorkellingTrip();
    $this->actingAs($this->admin)->put(route('admin.trips.update', $trip), tripForm($trip, null, childPolicyPayload(['bands' => [
        ['min_age' => 0, 'max_age' => '3.99', 'discount_type' => 'free'],
        ['min_age' => 4, 'max_age' => '11.99', 'discount_type' => 'percent', 'discount_value' => 50],
    ]])))->assertSessionHasNoErrors();

    expect($trip->fresh()->childPolicy->bands->map(fn ($band) => [$band->min_age, $band->max_age])->all())->toBe([[0, 3], [4, 11]]);

    $this->actingAs($this->admin)->get(route('admin.trips.edit', $trip))->assertOk()->assertSee('value="3.99"', false)->assertSee('value="11.99"', false);
});
