<?php

use App\Enums\DiscountType;
use App\Models\Booking;
use App\Models\MealPlan;
use App\Models\Partner;
use App\Models\Room;
use App\Services\PaymentService;
use Carbon\CarbonImmutable;
use Laravel\Sanctum\Sanctum;

/**
 * The partner panel shows what clients see (facts, children prices, meal plans, route) at partner prices, and one
 * partner booking holds many customers with their own details.
 */
beforeEach(function () {
    $this->travelTo(CarbonImmutable::parse('2026-11-13 10:00'));
    $this->partner = Partner::factory()->create();
    Sanctum::actingAs($this->partner->user);
});

test('the catalogue carries the trip facts and, for one product, every partner price', function () {
    $trip = snorkellingTrip(['base_price' => 40, 'release_hours' => 72]);
    $trip->childPolicy()->delete();
    $policy = $trip->childPolicy()->create(['children_allowed' => true, 'adult_from_age' => 12]);
    $policy->bands()->create(['min_age' => 0, 'max_age' => 3, 'discount_type' => DiscountType::Free]);
    $policy->bands()->create(['min_age' => 4, 'max_age' => 11, 'discount_type' => DiscountType::Percent, 'discount_value' => 50]);

    $this->getJson('/api/v1/partner/catalogue?service=single_day_trips&nationality=IT')->assertOk()
        ->assertJsonPath('data.0.release_days', 3)
        ->assertJsonPath('data.0.prices', null);

    $item = $this->getJson("/api/v1/partner/catalogue?service=single_day_trips&nationality=IT&id={$trip->id}")->assertOk()
        ->assertJsonCount(1, 'data')->json('data.0');

    expect($item['prices']['adult']['customer']['amount_eur'])->toEqual(40)
        ->and($item['prices']['adult']['partner']['amount_eur'])->toEqual(34)
        ->and(array_column(array_column($item['prices']['children'], 'partner'), 'amount_eur'))->toEqual([0, 17]);

    // The breakdown matches what the quote charges.
    $this->postJson('/api/v1/partner/quotes', [
        'product_type' => 'trip', 'slug' => $trip->slug, 'nationality_code' => 'IT', 'booking_type' => 'group',
        'travel_date' => '2026-11-25', 'adults' => 1, 'children' => 1, 'child_ages' => [8],
    ])->assertOk()->assertJsonPath('data.partner_total', 51)->assertJsonPath('data.balance_due_on', fn (?string $date) => $date !== null && $date <= '2026-11-25');
});

test('the catalogue id filter needs its service', function () {
    $this->getJson('/api/v1/partner/catalogue?id=1')->assertUnprocessable()->assertJsonValidationErrors(['service']);
});

test('hotel rooms list their building, capacity and meal plans, and the price list their supplements', function () {
    $room = Room::factory()->create(['base_price' => 80, 'max_adults' => 2]);
    $room->building->update(['release_days' => 7, 'stars' => 5]);
    [$breakfast, $half] = [MealPlan::factory()->create(), MealPlan::factory()->create()];
    $room->mealPlans()->create(['meal_plan_id' => $breakfast->id, 'is_default' => true, 'adult_price' => 0, 'child_price' => 0]);
    $room->mealPlans()->create(['meal_plan_id' => $half->id, 'is_default' => false, 'adult_price' => 18, 'child_price' => 9]);

    $this->getJson('/api/v1/partner/catalogue?service=accommodation&nationality=IT')->assertOk()
        ->assertJsonPath('data.0.room.building.stars', 5)
        ->assertJsonPath('data.0.release_days', 7)
        ->assertJsonPath('data.0.room.meal_plans.0.included', true)
        ->assertJsonPath('data.0.room.meal_plans.1.adult_price.amount_eur', 18);

    $this->getJson('/api/v1/partner/price-list?service=accommodation&nationality=IT')->assertOk()
        ->assertJsonPath('data.0.release_days', 7)
        ->assertJsonPath('data.0.details.meal_plans.1.adult.partner.amount_eur', 18)
        ->assertJsonPath('data.0.details.meal_plans.1.child.partner.amount_eur', 9);
});

test('one partner booking holds many customers with their own data, seen only by the partner', function () {
    $room = Room::factory()->create(['base_price' => 80, 'max_adults' => 2, 'max_children' => 0, 'max_total' => 2, 'units' => 12, 'min_nights' => 1]);
    $names = fn (int $i): array => ['first_name' => "Guest{$i}", 'last_name' => 'Group', 'type' => 'adult', 'nationality' => $i % 2 ? 'IT' : 'EG', 'passport_number' => "P{$i}", 'email' => "g{$i}@example.com", 'phone' => "+39 33{$i}"];

    $response = $this->postJson('/api/v1/partner/bookings', [
        'product_type' => 'room', 'nationality_code' => 'IT', 'check_in' => '2026-12-01', 'check_out' => '2026-12-03',
        'adults' => 20, 'children' => 0, 'child_ages' => [],
        'rooms' => array_fill(0, 10, ['room_id' => $room->id, 'adults' => 2, 'children_ages' => [], 'extra_beds' => 0, 'cots' => 0]),
        'lead' => ['name' => 'Guest0 Group', 'email' => 'lead@example.com', 'phone' => '+39 333'],
        'travelers' => array_map($names, range(0, 19)),
    ])->assertCreated()
        ->assertJsonCount(20, 'data.travelers')
        ->assertJsonCount(10, 'data.rooms')
        ->assertJsonPath('data.travelers.19.passport_number', 'P19')
        ->assertJsonPath('data.travelers.19.phone', '+39 3319');

    // Rooming list: the customers are in the rooms in order.
    $ids = array_column($response->json('data.travelers'), 'id');
    expect($response->json('data.rooms.9.traveler_ids'))->toBe([$ids[18], $ids[19]]);

    $booking = Booking::query()->where('reference', $response->json('data.reference'))->firstOrFail();
    app('auth')->forgetGuards();
    $client = $this->withHeaders(['Authorization' => ''])->getJson("/api/v1/bookings/{$booking->reference}?token={$booking->access_token}")->assertOk();
    expect($client->getContent())->not->toContain('passport_number')->not->toContain('g19@example.com');
});

test('the booking shows its balance due date and the route of the trip', function () {
    $trip = snorkellingTrip(['base_price' => 40, 'deposit_percent' => 25, 'route_stops' => [
        ['name' => ['en' => 'Hotel', 'it' => 'Albergo'], 'lat' => 27.9, 'lng' => 34.3, 'kind' => 'pickup'],
        ['name' => ['en' => 'Marina', 'it' => 'Marina'], 'lat' => 27.8, 'lng' => 34.2, 'kind' => 'dropoff'],
    ]]);

    $this->postJson('/api/v1/partner/bookings', [
        'product_type' => 'trip', 'slug' => $trip->slug, 'nationality_code' => 'IT', 'booking_type' => 'group', 'travel_date' => '2026-12-20', 'adults' => 1,
        'lead' => ['name' => 'Giulia Rossi', 'email' => 'giulia@example.com'],
        'travelers' => [['first_name' => 'Giulia', 'last_name' => 'Rossi', 'type' => 'adult']],
    ])->assertCreated()
        ->assertJsonPath('data.product.route_stops.0.name', 'Hotel')
        ->assertJsonPath('data.balance_due_on', fn (?string $date) => $date !== null && $date <= '2026-12-20');
});

describe('payment terms', function () {
    function partnerTermsPayload(string $slug, array $overrides = []): array
    {
        return [
            'product_type' => 'trip', 'slug' => $slug, 'nationality_code' => 'IT', 'booking_type' => 'group', 'travel_date' => '2026-12-20', 'adults' => 1,
            'lead' => ['name' => 'Giulia Rossi', 'email' => 'giulia@example.com'],
            'travelers' => [['first_name' => 'Giulia', 'last_name' => 'Rossi', 'type' => 'adult']],
            ...$overrides,
        ];
    }

    test('a partner pays in full: the whole partner total is due now and no balance is left', function () {
        $trip = snorkellingTrip(['base_price' => 40, 'deposit_percent' => 25]);

        $this->postJson('/api/v1/partner/bookings', partnerTermsPayload($trip->slug, ['pay_in_full' => true]))->assertCreated()
            ->assertJsonPath('data.totals.total', 34)
            ->assertJsonPath('data.totals.deposit_amount', 34)
            ->assertJsonPath('data.totals.balance_amount', 0)
            ->assertJsonPath('data.balance_due_on', null);

        expect(app(PaymentService::class)->amountDueNow(Booking::query()->latest('id')->first()))->toBe(34.0);
    });

    test('with a deposit the balance is due within the partner days, at the latest on the service date', function () {
        $trip = snorkellingTrip(['base_price' => 40, 'deposit_percent' => 25]);
        $this->actingAs(staffUser())->patch(route('admin.partners.payment-terms', $this->partner), ['balance_due_days' => 14])->assertSessionHasNoErrors();
        Sanctum::actingAs($this->partner->fresh()->user);

        $this->postJson('/api/v1/partner/quotes', partnerTermsPayload($trip->slug))->assertOk()->assertJsonPath('data.balance_due_on', '2026-11-27');
        $reference = $this->postJson('/api/v1/partner/bookings', partnerTermsPayload($trip->slug))->assertCreated()
            ->assertJsonPath('data.balance_due_on', '2026-11-27')->assertJsonPath('data.totals.balance_amount', 25.5)->json('data.reference');
        $this->postJson('/api/v1/partner/quotes', partnerTermsPayload($trip->slug, ['travel_date' => '2026-11-20']))->assertOk()->assertJsonPath('data.balance_due_on', '2026-11-20');

        // New terms do not move the bookings already made.
        $this->partner->update(['balance_due_days' => 3]);
        Sanctum::actingAs($this->partner->user()->first());
        $this->getJson("/api/v1/bookings/{$reference}")->assertJsonPath('data.balance_due_on', '2026-11-27');
        $this->getJson('/api/v1/partner/profile')->assertJsonPath('data.balance_due_days', 3);
    });
});

test('an Italian partner gets Italian price lines, and the booking keeps the pick-up hotel apart from the requests', function () {
    $trip = snorkellingTrip(['base_price' => 40]);
    $payload = ['product_type' => 'trip', 'slug' => $trip->slug, 'nationality_code' => 'IT', 'booking_type' => 'group', 'travel_date' => '2026-12-20', 'adults' => 1, 'children' => 1, 'child_ages' => [8]];

    $this->withHeaders(['Accept-Language' => 'it'])->postJson('/api/v1/partner/quotes', $payload)->assertOk()
        ->assertJsonPath('data.lines.0.label', 'Adulto')->assertJsonPath('data.lines.1.label', 'Bambino 4-11 anni (sconto 50%)');

    $this->postJson('/api/v1/partner/bookings', [...$payload,
        'lead' => ['name' => 'Giulia Rossi', 'email' => 'giulia@example.com'],
        'travelers' => [['first_name' => 'Giulia', 'last_name' => 'Rossi', 'type' => 'adult'], ['first_name' => 'Luca', 'last_name' => 'Rossi', 'type' => 'child', 'age' => 8]],
        'notes' => "Vegetarian lunch\nPick-up hotel: Marriott Mena House, Giza\nVoucher: without prices",
    ])->assertCreated()->assertJsonPath('data.pickup_hotel', 'Marriott Mena House, Giza')->assertJsonPath('data.requests', 'Vegetarian lunch');
});
