<?php

use App\Models\Booking;
use App\Models\Building;
use App\Models\MealPlan;
use App\Models\Room;
use App\Models\RoomMealPlan;
use Carbon\CarbonImmutable;

beforeEach(function () {
    $this->travelTo(CarbonImmutable::parse('2026-11-13 10:00'));
    seedCurrencies();
    $building = Building::factory()->create();
    $this->room = Room::factory()->for($building)->create(['max_adults' => 2, 'max_children' => 1, 'max_total' => 3, 'base_price' => 80]);
    $this->bb = MealPlan::factory()->create(['code' => 'BB', 'name' => ['en' => 'Bed & breakfast', 'it' => 'Colazione']]);
    $this->hb = MealPlan::factory()->create(['code' => 'HB', 'name' => ['en' => 'Half board', 'it' => 'Mezza pensione']]);
    $this->ai = MealPlan::factory()->create(['code' => 'AI', 'name' => ['en' => 'All inclusive'], 'is_active' => false]);
    RoomMealPlan::query()->create(['room_id' => $this->room->id, 'meal_plan_id' => $this->bb->id, 'adult_price' => 12, 'is_default' => true]);
    RoomMealPlan::query()->create(['room_id' => $this->room->id, 'meal_plan_id' => $this->hb->id, 'adult_price' => 15, 'child_price' => 8]);
    RoomMealPlan::query()->create(['room_id' => $this->room->id, 'meal_plan_id' => $this->ai->id, 'adult_price' => 40]);
});

function mealPlanStay(array $room): array
{
    return ['check_in' => '2026-12-01', 'check_out' => '2026-12-03', 'rooms' => [$room]];
}

test('rooms list the active meal plans they offer, the included one first and free', function () {
    $plans = $this->getJson("/api/v1/rooms/{$this->room->id}")->assertOk()->json('data.meal_plans');

    expect(array_column($plans, 'code'))->toBe(['BB', 'HB'])
        ->and($plans[0]['included'])->toBeTrue()
        ->and($plans[0]['adult_price']['amount_eur'])->toEqual(0)
        ->and($plans[1]['adult_price']['amount_eur'])->toEqual(15)
        ->and($plans[1]['child_price']['amount_eur'])->toEqual(8);
});

test('the included plan costs nothing; another plan adds its supplement per guest and night', function () {
    $this->postJson('/api/v1/rooms/quote', mealPlanStay(['room_id' => $this->room->id, 'adults' => 2, 'children_ages' => [6]]))
        ->assertOk()
        ->assertJsonPath('data.total', 160)
        ->assertJsonPath('data.rooms.0.meal_plan.code', 'BB');

    // 2 nights: 160 room + 2 adults × 15 × 2 + 1 child × 8 × 2 = 236.
    $this->postJson('/api/v1/rooms/quote', mealPlanStay(['room_id' => $this->room->id, 'adults' => 2, 'children_ages' => [6], 'meal_plan_id' => $this->hb->id]))
        ->assertOk()
        ->assertJsonPath('data.total', 236)
        ->assertJsonPath('data.rooms.0.extras_total', 76)
        ->assertJsonPath('data.rooms.0.meal_plan.name', 'Half board');
});

test('a plan the room does not offer, or an inactive one, is rejected', function () {
    $other = MealPlan::factory()->create();

    foreach ([$other->id, $this->ai->id] as $planId) {
        $this->postJson('/api/v1/rooms/quote', mealPlanStay(['room_id' => $this->room->id, 'adults' => 2, 'meal_plan_id' => $planId]))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['rooms.0.meal_plan_id']);
    }
});

test('the booked room keeps its meal plan for the confirmation and the voucher', function () {
    $reference = $this->postJson('/api/v1/bookings', [
        ...mealPlanStay(['room_id' => $this->room->id, 'adults' => 2, 'meal_plan_id' => $this->hb->id]),
        'nationality_code' => 'IT',
        'lead' => ['name' => 'Anna Rossi', 'email' => 'anna@example.com'],
        'travelers' => [['first_name' => 'Anna', 'last_name' => 'Rossi', 'type' => 'adult'], ['first_name' => 'Marco', 'last_name' => 'Rossi', 'type' => 'adult']],
    ])->assertCreated()->assertJsonPath('data.rooms.0.meal_plan.name', 'Half board')->json('data.reference');

    $room = Booking::query()->where('reference', $reference)->sole()->rooms->sole();
    expect($room->meal_plan_id)->toBe($this->hb->id)
        ->and((float) $room->total)->toBe(220.0);
});

test('rooms without meal plans price as before', function () {
    $plain = Room::factory()->for($this->room->building)->create(['max_adults' => 2, 'base_price' => 50]);

    $this->postJson('/api/v1/rooms/quote', mealPlanStay(['room_id' => $plain->id, 'adults' => 2]))
        ->assertOk()
        ->assertJsonPath('data.total', 100)
        ->assertJsonPath('data.rooms.0.meal_plan', null);
});
