<?php

use App\Enums\RoomAvailabilityStatus;
use App\Models\Booking;
use App\Models\MealPlan;
use App\Models\Partner;
use App\Models\Room;
use App\Models\RoomAvailability;
use App\Services\PartnerBookingService;
use App\Services\RoomService;
use App\Services\VoucherService;
use Carbon\CarbonImmutable;

/**
 * Staff side of a partner booking with many customers: changes keep the paid meal plans and the history, travellers
 * can be corrected, calendars count units, and the voucher prints what the guest needs.
 */
beforeEach(function () {
    $this->withoutVite();
    $this->travelTo(CarbonImmutable::parse('2026-11-13 10:00'));
    $this->admin = staffUser();
    $this->room = Room::factory()->create(['name' => ['en' => 'A standard double room with a very long commercial name'], 'number' => '102', 'base_price' => 80, 'max_adults' => 2, 'max_children' => 0, 'max_total' => 2, 'units' => 12, 'min_nights' => 1]);
    $this->half = MealPlan::factory()->create(['name' => ['en' => 'Half board']]);
    $this->room->mealPlans()->create(['meal_plan_id' => MealPlan::factory()->create()->id, 'is_default' => true, 'adult_price' => 0, 'child_price' => 0]);
    $this->room->mealPlans()->create(['meal_plan_id' => $this->half->id, 'is_default' => false, 'adult_price' => 20, 'child_price' => 10]);

    $this->booking = app(PartnerBookingService::class)->book(Partner::factory()->create(), [
        'product_type' => 'room', 'nationality_code' => 'IT', 'check_in' => '2026-12-01', 'check_out' => '2026-12-03', 'adults' => 10, 'children' => 0, 'child_ages' => [],
        'rooms' => array_fill(0, 5, ['room_id' => $this->room->id, 'adults' => 2, 'children_ages' => [], 'extra_beds' => 0, 'cots' => 0, 'meal_plan_id' => $this->half->id]),
        'lead' => ['name' => 'Guest0 Group', 'email' => 'lead@example.com'],
        'travelers' => array_map(fn (int $i): array => ['first_name' => "Guest{$i}", 'last_name' => 'Group', 'type' => 'adult'], range(0, 9)),
        'notes' => "Late arrival\nVoucher: without prices",
    ], 'EUR', 'en');
});

function editorRooms(Booking $booking): array
{
    return $booking->rooms->map(fn ($room): array => ['room_id' => $room->room_id, 'adults' => $room->adults, 'children_ages' => [], 'extra_beds' => 0, 'cots' => 0, 'meal_plan_id' => $room->meal_plan_id])->all();
}

test('moving the dates of a group stay keeps its meal plans and stores the whole change in the history', function () {
    $this->actingAs($this->admin)->get(route('admin.bookings.edit', $this->booking))->assertOk()->assertSee('"meal_plan_id":'.$this->half->id, false);

    $this->putJson(route('admin.bookings.update', $this->booking), ['check_in' => '2026-12-05', 'check_out' => '2026-12-07', 'rooms' => editorRooms($this->booking), 'note' => str_repeat('Reason. ', 50)])->assertOk();

    $booking = $this->booking->fresh(['rooms', 'statusLogs']);
    expect((float) $booking->total)->toBe((float) $this->booking->total)
        ->and($booking->rooms->pluck('meal_plan_name')->unique()->all())->toBe(['Half board'])
        ->and($booking->statusLogs->max(fn ($log): int => mb_strlen((string) $log->note)))->toBeGreaterThan(255);
});

test('dropping a meal plan shows in the preview', function () {
    $rooms = array_map(fn (array $room): array => [...$room, 'meal_plan_id' => null], editorRooms($this->booking));
    $diff = $this->actingAs($this->admin)->postJson(route('admin.bookings.preview', $this->booking), ['rooms' => $rooms])->assertOk()->json('data.diff');

    expect(collect($diff)->firstWhere('field', 'rooms'))->toMatchArray(['changed' => true]);
});

test('staff correct the travellers of this booking only', function () {
    $traveler = $this->booking->travelers->last();
    $row = ['id' => $traveler->id, 'first_name' => 'Anna', 'last_name' => 'Rossi', 'nationality' => 'it', 'passport_number' => 'YA1', 'phone' => '+39 1', 'email' => 'anna@example.com'];
    $this->actingAs($this->admin)->patch(route('admin.bookings.travelers', $this->booking), ['travelers' => [$row]])->assertSessionHasNoErrors()->assertRedirect();
    expect($traveler->fresh())->first_name->toBe('Anna')->nationality->toBe('IT')->passport_number->toBe('YA1')->email->toBe('anna@example.com');

    $other = Booking::factory()->create();
    $this->patch(route('admin.bookings.travelers', $other), ['travelers' => [$row]])->assertSessionHasErrors('travelers.0.id');
});

test('the calendars count the units taken', function () {
    $cell = fn (): array => app(RoomService::class)->occupancy(CarbonImmutable::parse('2026-12-01'))['buildings'][0]['rooms'][0]['cells'][0];
    expect($cell())->toMatchArray(['status' => 'partial', 'taken' => 5]);

    foreach (range(6, 12) as $unit) {
        RoomAvailability::factory()->create(['room_id' => $this->room->id, 'date' => '2026-12-01', 'unit' => $unit, 'status' => RoomAvailabilityStatus::Booked, 'booking_id' => Booking::factory()->create()->id]);
    }
    expect($cell())->toMatchArray(['status' => 'booked', 'taken' => 12])->and($cell()['bookings'])->toHaveCount(8);
    $this->actingAs($this->admin)->get(route('admin.calendar.index', ['month' => '2026-12']))->assertOk()->assertSee('12/12');
    $this->get(route('admin.rooms.calendar', [$this->room, 'month' => '2026-12']))->assertOk()->assertSee('5 of 12 taken');
});

test('a room with several units has no single door number, and the voucher skips the team instruction', function () {
    expect($this->booking->rooms->pluck('room_number')->filter()->all())->toBe([])
        ->and(app(VoucherService::class)->render($this->booking))->toStartWith('%PDF');

    $html = view('pdf.voucher', [
        'booking' => $this->booking->load('rooms.guests.traveler'), 'locale' => 'en', 'withPrices' => false, 'service' => '', 'serviceDate' => '', 'meetingPoint' => null, 'route' => '', 'transferDetails' => '', 'issuedOn' => '',
        'hasBalance' => false, 'balanceDueOn' => '', 'prices' => [], 'requests' => 'Late arrival', 'company' => ['name' => '', 'address' => '', 'email' => '', 'phone' => '', 'whatsapp' => ''],
    ])->render();
    expect($html)->toContain('Guest8 Group, Guest9 Group')->toContain('10 adults')->toContain('2 nights')->not->toContain('#102');
});
