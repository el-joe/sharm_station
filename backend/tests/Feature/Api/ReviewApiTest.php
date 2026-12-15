<?php

use App\Enums\BookingStatus;
use App\Models\Booking;
use App\Models\Review;
use App\Models\Room;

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
