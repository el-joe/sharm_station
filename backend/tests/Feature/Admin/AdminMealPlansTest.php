<?php

use App\Enums\UserRole;
use App\Models\MealPlan;
use App\Models\Room;
use App\Models\RoomMealPlan;

beforeEach(function () {
    $this->withoutVite();
    $this->admin = staffUser();
});

test('meal plans are listed, created with an upper-case unique code, updated and deleted', function () {
    $this->actingAs($this->admin)->get(route('admin.meal-plans.index', ['new' => 1]))->assertOk()->assertSee('New meal plan');

    $this->actingAs($this->admin)->post(route('admin.meal-plans.store'), ['code' => 'hb', 'name' => ['en' => 'Half board', 'it' => 'Mezza pensione'], 'description' => ['en' => 'Breakfast and dinner'], 'is_active' => 1])
        ->assertSessionHasNoErrors();
    $plan = MealPlan::query()->where('code', 'HB')->sole();
    expect($plan->getTranslations('name'))->toBe(['en' => 'Half board', 'it' => 'Mezza pensione']);

    $this->actingAs($this->admin)->post(route('admin.meal-plans.store'), ['code' => 'HB', 'name' => ['en' => 'Again']])->assertSessionHasErrors('code');

    $this->actingAs($this->admin)->put(route('admin.meal-plans.update', $plan), ['code' => 'HB', 'name' => ['en' => 'Half board plus']])->assertSessionHasNoErrors();
    expect($plan->fresh()->is_active)->toBeFalse();

    $this->actingAs($this->admin)->get(route('admin.meal-plans.index', ['plan' => $plan->id]))->assertOk()->assertSee('Half board plus')->assertSee('Hidden on the website');

    $this->actingAs($this->admin)->delete(route('admin.meal-plans.destroy', $plan))->assertRedirect(route('admin.meal-plans.index'));
    expect(MealPlan::query()->count())->toBe(0);
});

test('the room editor sets the offered plans, their supplements and the included one', function () {
    $room = Room::factory()->create();
    $bb = MealPlan::factory()->create(['code' => 'BB']);
    $hb = MealPlan::factory()->create(['code' => 'HB']);
    $fb = MealPlan::factory()->create(['code' => 'FB']);
    RoomMealPlan::query()->create(['room_id' => $room->id, 'meal_plan_id' => $fb->id, 'adult_price' => 30]);

    $this->actingAs($this->admin)->get(route('admin.rooms.edit', $room))->assertOk()->assertSee('Meal plans')->assertSee('room-meal-plans', false);

    $payload = fn (array $plans, ?int $default): array => [
        'building_id' => $room->building_id, 'name' => ['en' => 'Double'], 'room_type' => 'double', 'status' => 'active',
        'max_adults' => 2, 'max_children' => 1, 'max_total' => 3, 'pricing_mode' => 'per_room', 'base_price' => 80, 'min_nights' => 1,
        'meal_plans' => $plans, 'meal_plan_default' => $default,
    ];
    $plans = [
        $bb->id => ['offered' => '1', 'adult_price' => '', 'child_price' => ''],
        $hb->id => ['offered' => '1', 'adult_price' => '15', 'child_price' => '8'],
        $fb->id => ['offered' => '0', 'adult_price' => '30', 'child_price' => ''],
    ];

    // The included plan must be one of the offered plans.
    $this->actingAs($this->admin)->put(route('admin.rooms.update', $room), $payload($plans, $fb->id))->assertSessionHasErrors('meal_plan_default');

    $this->actingAs($this->admin)->put(route('admin.rooms.update', $room), $payload($plans, $bb->id))->assertSessionHasNoErrors();
    $offers = RoomMealPlan::query()->where('room_id', $room->id)->get()->keyBy('meal_plan_id');
    expect($offers->keys()->sort()->values()->all())->toBe([$bb->id, $hb->id])
        ->and($offers[$bb->id]->is_default)->toBeTrue()
        ->and((float) $offers[$hb->id]->adult_price)->toBe(15.0)
        ->and((float) $offers[$hb->id]->child_price)->toBe(8.0);
});

test('only users who manage prices change the meal plans of a room', function () {
    $room = Room::factory()->create();
    $plan = MealPlan::factory()->create();
    RoomMealPlan::query()->create(['room_id' => $room->id, 'meal_plan_id' => $plan->id, 'is_default' => true]);

    $this->actingAs(staffUser(UserRole::Editor))->put(route('admin.rooms.update', $room), [
        'building_id' => $room->building_id, 'name' => ['en' => 'Double'], 'room_type' => 'double', 'status' => 'active',
        'max_adults' => 2, 'max_children' => 1, 'max_total' => 3, 'min_nights' => 1, 'meal_plans' => [], 'meal_plan_default' => null,
    ]);

    expect(RoomMealPlan::query()->where('room_id', $room->id)->count())->toBe(1);
});
