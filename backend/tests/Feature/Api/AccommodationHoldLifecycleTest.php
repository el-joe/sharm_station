<?php

use App\Enums\BookingStatus;
use App\Enums\RoomAvailabilityStatus;
use App\Models\Booking;
use App\Models\Building;
use App\Models\PaymentMethod;
use App\Models\PaymentProof;
use App\Models\Room;
use App\Models\RoomAvailability;
use App\Services\BookingService;
use App\Services\Payments\FakeGateway;
use Carbon\CarbonImmutable;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

/**
 * SRS 6.5: unpaid stays hold their rooms until the payment deadline; paid or confirmed stays own their nights,
 * and a proof of payment under review keeps the hold. Cancelling frees the nights but keeps date price overrides.
 */
beforeEach(function () {
    $this->travelTo(CarbonImmutable::parse('2026-11-13 10:00'));
    Storage::fake('local');
    seedCurrencies();
    $this->room = Room::factory()->for(Building::factory()->create())->create(['base_price' => 100, 'max_adults' => 2, 'max_total' => 2]);
    $this->bank = PaymentMethod::factory()->create(['code' => 'bank_transfer']);
    $this->card = PaymentMethod::factory()->online()->create(['code' => 'card']);
});

function holdStay(Room $room): Booking
{
    $response = test()->postJson('/api/v1/bookings', [
        'room_id' => $room->id,
        'check_in' => '2026-12-01',
        'check_out' => '2026-12-03',
        'adults' => 1,
        'nationality_code' => 'IT',
        'lead' => ['name' => 'Anna Rossi', 'email' => 'anna@example.com'],
        'travelers' => [['first_name' => 'Anna', 'last_name' => 'Rossi', 'type' => 'adult']],
    ])->assertCreated();

    return Booking::query()->where('reference', $response->json('data.reference'))->sole();
}

function stayIsQuotable(Room $room): bool
{
    return test()->postJson('/api/v1/rooms/quote', ['room_id' => $room->id, 'check_in' => '2026-12-01', 'check_out' => '2026-12-03', 'adults' => 1])->isOk();
}

test('a paid stay books its nights for good, so the room stays taken after the hold time', function () {
    $booking = holdStay($this->room);
    expect(RoomAvailability::query()->where('booking_id', $booking->id)->pluck('status')->unique()->all())->toBe([RoomAvailabilityStatus::Held]);

    $reference = $this->postJson("/api/v1/bookings/{$booking->reference}/checkout", ['token' => $booking->access_token, 'payment_method_id' => $this->card->id])
        ->assertCreated()
        ->json('data.session_reference');
    $payload = json_encode(['type' => 'payment.succeeded', 'reference' => $reference, 'transaction_id' => 'tx_stay']);
    $signature = (new FakeGateway(config('payments.gateways.fake.webhook_secret')))->sign($payload);
    $this->call('POST', '/api/v1/payments/webhooks/fake', [], [], [], ['CONTENT_TYPE' => 'application/json', 'HTTP_X_FAKE_SIGNATURE' => $signature], $payload)->assertOk();

    expect($booking->fresh()->status)->toBe(BookingStatus::Confirmed);
    $nights = RoomAvailability::query()->where('booking_id', $booking->id)->get();
    expect($nights)->toHaveCount(2)
        ->and($nights->pluck('status')->unique()->all())->toBe([RoomAvailabilityStatus::Booked])
        ->and($nights->whereNotNull('held_until'))->toBeEmpty();

    $this->travel(BookingService::DEFAULT_HOLD_MINUTES + 5)->minutes();

    expect(stayIsQuotable($this->room))->toBeFalse();
});

test('a proof under review keeps the rooms held, a rejection restores the deadline and an approval books them', function () {
    $booking = holdStay($this->room);
    $upload = fn () => $this->post("/api/v1/bookings/{$booking->reference}/proofs", [
        'token' => $booking->access_token,
        'payment_method_id' => $this->bank->id,
        'files' => [UploadedFile::fake()->image('receipt.jpg')],
    ], ['Accept' => 'application/json'])->assertCreated();

    $upload();
    expect(RoomAvailability::query()->where('booking_id', $booking->id)->whereNotNull('held_until')->exists())->toBeFalse();

    $this->travel(BookingService::DEFAULT_HOLD_MINUTES + 5)->minutes();
    expect(stayIsQuotable($this->room))->toBeFalse();

    $admin = staffUser();
    $this->actingAs($admin)->post(route('admin.receipts.reject', PaymentProof::query()->latest('id')->first()), ['rejection_reason' => 'Unreadable'])->assertRedirect();

    $booking->refresh();
    expect($booking->status)->toBe(BookingStatus::AwaitingPayment)
        ->and(RoomAvailability::query()->where('booking_id', $booking->id)->pluck('held_until')->map->toDateTimeString()->unique()->all())
        ->toBe([$booking->payment_due_at->toDateTimeString()]);

    $upload();
    $this->actingAs($admin)->post(route('admin.receipts.approve', PaymentProof::query()->latest('id')->first()))->assertRedirect();

    expect($booking->fresh()->status)->toBe(BookingStatus::Confirmed)
        ->and(RoomAvailability::query()->where('booking_id', $booking->id)->pluck('status')->unique()->all())->toBe([RoomAvailabilityStatus::Booked]);
});

test('cancelling a stay frees its nights but keeps the price overrides of those dates', function () {
    RoomAvailability::factory()->for($this->room)->create(['date' => '2026-12-01', 'status' => RoomAvailabilityStatus::Open, 'price_override' => 150]);
    $booking = holdStay($this->room);
    expect((float) $booking->total)->toBe(250.0);

    app(BookingService::class)->changeStatus($booking, BookingStatus::Cancelled, staffUser(), 'Cancelled by the admin');

    $override = RoomAvailability::query()->where('room_id', $this->room->id)->whereDate('date', '2026-12-01')->sole();
    expect($override->status)->toBe(RoomAvailabilityStatus::Open)
        ->and($override->booking_id)->toBeNull()
        ->and((float) $override->price_override)->toBe(150.0)
        ->and(RoomAvailability::query()->where('booking_id', $booking->id)->exists())->toBeFalse()
        ->and(stayIsQuotable($this->room))->toBeTrue();
});
