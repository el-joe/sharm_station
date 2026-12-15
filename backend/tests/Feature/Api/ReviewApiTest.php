<?php

use App\Enums\BookingStatus;
use App\Models\Booking;
use App\Models\Partner;
use App\Models\Review;
use App\Models\Room;
use Laravel\Sanctum\Sanctum;

beforeEach(function () {
    $this->withoutVite();
});

test('a client reviews a completed booking; it is shown on the product page once approved', function () {
    $trip = snorkellingTrip(['status' => 'published']);
    $booking = Booking::factory()->create(['bookable_type' => 'trip', 'bookable_id' => $trip->id, 'status' => BookingStatus::Completed, 'access_token' => 'tok', 'lead_name' => 'Giulia Rossi']);

    $this->getJson("/api/v1/bookings/{$booking->reference}?token=tok")->assertJsonPath('data.review.can_review', true);

    $this->postJson("/api/v1/bookings/{$booking->reference}/review", ['token' => 'tok', 'rating' => 5, 'title' => 'Wonderful', 'body' => 'Great guide and clear water.'])
        ->assertCreated()->assertJsonPath('data.status', 'pending');

    $this->getJson("/api/v1/trips/{$trip->slug}")->assertJsonPath('data.guest_reviews.count', 0);

    $review = Review::query()->firstOrFail();
    expect($review->author_name)->toBe('Giulia Rossi')->and($review->source)->toBe('client');

    $this->actingAs(staffUser())->patch(route('admin.reviews.status', $review), ['status' => 'approved'])->assertRedirect();

    $this->getJson("/api/v1/trips/{$trip->slug}")
        ->assertJsonPath('data.guest_reviews.count', 1)
        ->assertJsonPath('data.guest_reviews.average', 5)
        ->assertJsonPath('data.guest_reviews.items.0.verified', true);

    $this->postJson("/api/v1/bookings/{$booking->reference}/review", ['token' => 'tok', 'rating' => 4, 'body' => 'Second try here.'])->assertUnprocessable();
});

test('bookings that are not completed cannot be reviewed and strangers get a 404', function () {
    $booking = Booking::factory()->create(['status' => BookingStatus::Confirmed, 'access_token' => 'tok']);

    $this->postJson("/api/v1/bookings/{$booking->reference}/review", ['token' => 'tok', 'rating' => 5, 'body' => 'Nice nice nice.'])->assertUnprocessable();
    $this->postJson("/api/v1/bookings/{$booking->reference}/review", ['token' => 'nope', 'rating' => 5, 'body' => 'Nice nice nice.'])->assertNotFound();
});

test('a room booking is reviewed on its accommodation and staff can add reviews to any product', function () {
    $room = Room::factory()->create();
    $booking = Booking::factory()->create(['bookable_type' => 'room', 'bookable_id' => $room->id, 'status' => BookingStatus::Completed, 'access_token' => 'tok']);

    $this->postJson("/api/v1/bookings/{$booking->reference}/review", ['token' => 'tok', 'rating' => 4, 'body' => 'Lovely sea view room.'])->assertCreated();
    expect(Review::query()->first()->reviewable_type)->toBe('building');

    $this->actingAs(staffUser())->post(route('admin.reviews.store'), [
        'product' => 'building:'.$room->building_id, 'author_name' => 'Marco', 'rating' => 3, 'body' => 'Good value.', 'locale' => 'it', 'status' => 'approved',
    ])->assertSessionHasNoErrors();

    $this->actingAs(staffUser())->post(route('admin.reviews.store'), ['product' => 'building:999999', 'author_name' => 'X', 'rating' => 3, 'body' => 'x', 'locale' => 'en', 'status' => 'approved'])
        ->assertSessionHasErrors('product');

    $this->actingAs(staffUser())->get(route('admin.reviews.index'))->assertOk()->assertSee('Marco');
});

test('every customer of a partner booking reviews it from the QR code link, which opens nothing else', function () {
    $this->travelTo('2026-11-25 12:00');
    $partner = Partner::factory()->create();
    $trip = snorkellingTrip();
    $booking = Booking::factory()->create(['bookable_type' => 'trip', 'bookable_id' => $trip->id, 'partner_id' => $partner->id, 'status' => BookingStatus::Confirmed, 'start_date' => '2026-11-26', 'adults' => 2, 'children' => 0, 'lead_name' => 'Secret Client', 'locale' => 'en']);

    Sanctum::actingAs($partner->user);
    $invite = $this->getJson("/api/v1/bookings/{$booking->reference}")->assertOk()->assertJsonPath('data.review_invite.state', 'too_early')->json('data.review_invite');
    expect($invite['qr_code'])->toStartWith('data:image/png;base64,')->and($invite['url'])->toContain("/review/{$booking->reference}?code=");
    expect($this->getJson('/api/v1/partner/bookings')->json('data.0'))->not->toHaveKey('review_invite');

    app('auth')->forgetGuards();
    $url = "/api/v1/review-invites/{$booking->reference}/".str($invite['url'])->after('code=');
    $page = $this->getJson($url)->assertOk()->assertJsonPath('data.product.title', 'Ras Mohammed snorkelling');
    expect($page->getContent())->not->toContain('Secret Client')->not->toContain($booking->access_token);
    $review = ['rating' => 5, 'author_name' => 'Anna', 'body' => 'Great guide and clear water.'];
    $this->postJson($url, $review)->assertUnprocessable();

    $this->travelTo('2026-11-26 18:00');
    $this->postJson($url, [...$review, 'author_name' => ''])->assertJsonValidationErrors('author_name');
    $this->postJson($url, $review)->assertCreated()->assertJsonPath('data.status', 'pending');
    $this->postJson($url, [...$review, 'author_name' => 'Luca'])->assertCreated();
    $this->postJson($url, [...$review, 'author_name' => 'Third'])->assertUnprocessable();
    $this->getJson($url)->assertJsonPath('data.state', 'full');
    expect(Review::query()->where('booking_id', $booking->id)->pluck('author_name')->all())->toBe(['Anna', 'Luca']);

    $this->getJson("/api/v1/review-invites/{$booking->reference}/wrong-code")->assertNotFound();
    $code = str($invite['url'])->after('code=');
    $this->getJson("/api/v1/bookings/{$booking->reference}?token={$code}")->assertNotFound();
});
