<?php

use App\Enums\BookingStatus;
use App\Enums\ServiceType;
use App\Enums\TripType;
use App\Models\Booking;
use App\Models\Building;
use App\Models\Destination;
use App\Models\Package;
use App\Models\PackageIncludedTransfer;
use App\Models\PackageStage;
use App\Models\PackageStageTrip;
use App\Models\Partner;
use App\Models\Room;
use App\Models\TransferHub;
use App\Models\Trip;
use Carbon\CarbonImmutable;

beforeEach(function () {
    $this->travelTo(CarbonImmutable::parse('2026-11-13 10:00'));
    seedCurrencies();
    $this->luxor = Destination::factory()->create(['name' => ['en' => 'Luxor', 'it' => 'Luxor'], 'slug' => 'luxor']);
    $this->aswan = Destination::factory()->create(['name' => ['en' => 'Aswan', 'it' => 'Assuan'], 'slug' => 'aswan']);
    $this->hub = TransferHub::factory()->create(['destination_id' => $this->luxor->id]);
});

function recommendations(Booking $booking): array
{
    return test()->getJson("/api/v1/bookings/{$booking->reference}/recommendations?token={$booking->access_token}")->assertOk()->json('data');
}

function stayBooking(Room $room, array $attributes = []): Booking
{
    return Booking::factory()->create([
        'service_type' => ServiceType::Accommodation, 'bookable_type' => 'room', 'bookable_id' => $room->id,
        'start_date' => '2026-12-01', 'end_date' => '2026-12-05', 'check_in' => '2026-12-01', 'check_out' => '2026-12-05',
        'adults' => 2, 'children' => 1, ...$attributes,
    ]);
}

test('after a hotel room: a round-trip airport transfer to the hotel first, then trips there', function () {
    $hotel = Building::factory()->create(['destination_id' => $this->luxor->id, 'lat' => 25.7, 'lng' => 32.64]);
    $trip = Trip::factory()->create(['destination_id' => $this->luxor->id]);
    Trip::factory()->create(); // elsewhere

    $sections = recommendations(stayBooking(Room::factory()->create(['building_id' => $hotel->id])));

    expect(array_column($sections, 'kind'))->toBe(['transfer', 'trips'])
        ->and($sections[0]['transfer'])->toMatchArray([
            'hub_id' => $this->hub->id, 'date' => '2026-12-01', 'return_date' => '2026-12-05', 'passengers' => 3,
            'to' => ['name' => $hotel->name, 'lat' => 25.7, 'lng' => 32.64],
        ])
        ->and(array_column($sections[1]['items'], 'slug'))->toBe([$trip->slug])
        ->and($sections[1]['prefill'])->toBe(['date' => '2026-12-02', 'adults' => 2, 'children' => 1]);
});

test('after a trip: hotels with free rooms for the dates, a transfer, and other trips, not the booked one nor one booked separately', function () {
    $booked = Trip::factory()->create(['destination_id' => $this->luxor->id]);
    $alsoBooked = Trip::factory()->create(['destination_id' => $this->luxor->id]);
    $other = Trip::factory()->create(['destination_id' => $this->luxor->id]);
    $hotel = Building::factory()->create(['destination_id' => $this->luxor->id]);
    Room::factory()->create(['building_id' => $hotel->id]);
    $booking = Booking::factory()->create(['bookable_id' => $booked->id, 'start_date' => '2026-12-01', 'end_date' => '2026-12-01', 'lead_email' => 'giulia@example.com']);
    Booking::factory()->create(['bookable_id' => $alsoBooked->id, 'start_date' => '2026-12-01', 'end_date' => '2026-12-01', 'lead_email' => 'giulia@example.com']);

    $sections = recommendations($booking);

    expect(array_column($sections, 'kind'))->toBe(['stays', 'transfer', 'trips'])
        ->and(array_column($sections[0]['items'], 'slug'))->toBe([$hotel->slug])
        ->and($sections[0]['prefill'])->toMatchArray(['check_in' => '2026-12-01', 'check_out' => '2026-12-02'])
        ->and($sections[1]['transfer']['to'])->toBeNull()
        ->and(array_column($sections[2]['items'], 'slug'))->toBe([$other->slug]);
});

test('after a Nile cruise: hotels at the end city of the itinerary and Luxor/Aswan trips', function () {
    $cruise = Trip::factory()->create(['destination_id' => $this->luxor->id, 'type' => TripType::Nile, 'days' => 5, 'nights' => 4, 'itinerary_from' => 'Luxor', 'itinerary_to' => 'Aswan']);
    $aswanHotel = Building::factory()->create(['destination_id' => $this->aswan->id]);
    Room::factory()->create(['building_id' => $aswanHotel->id]);
    $aswanTrip = Trip::factory()->create(['destination_id' => $this->aswan->id]);

    $sections = recommendations(Booking::factory()->create(['service_type' => ServiceType::NileTrip, 'bookable_id' => $cruise->id, 'start_date' => '2026-12-01', 'end_date' => '2026-12-05']));

    expect(array_column($sections, 'kind'))->toBe(['stays', 'transfer', 'trips'])
        ->and($sections[0]['destination']['slug'])->toBe('aswan')
        ->and($sections[0]['prefill'])->toMatchArray(['check_in' => '2026-12-05', 'check_out' => '2026-12-07'])
        ->and(array_column($sections[2]['items'], 'slug'))->toBe([$aswanTrip->slug]);
});

test('after a package: no trips already in it and no transfer when transfers are included', function () {
    $package = Package::factory()->create(['destination_id' => $this->luxor->id]);
    $stage = PackageStage::factory()->create(['package_id' => $package->id, 'destination_id' => $this->luxor->id]);
    $included = Trip::factory()->create(['destination_id' => $this->luxor->id]);
    $extra = Trip::factory()->create(['destination_id' => $this->luxor->id]);
    PackageStageTrip::create(['package_stage_id' => $stage->id, 'trip_id' => $included->id, 'day_number' => 1, 'sort' => 1]);
    PackageIncludedTransfer::create(['package_id' => $package->id, 'from_place' => 'Airport', 'to_place' => 'Hotel', 'day_number' => 1]);

    $sections = recommendations(Booking::factory()->create(['service_type' => ServiceType::Package, 'bookable_type' => 'package', 'bookable_id' => $package->id, 'start_date' => '2026-12-01', 'end_date' => '2026-12-04']));

    expect(array_column($sections, 'kind'))->toBe(['trips'])
        ->and(array_column($sections[0]['items'], 'slug'))->toBe([$extra->slug]);
});

test('after a transfer: hotels for the stay, never a second transfer', function () {
    $hotel = Building::factory()->create(['destination_id' => $this->luxor->id]);
    Room::factory()->create(['building_id' => $hotel->id]);

    $sections = recommendations(Booking::factory()->create(['service_type' => ServiceType::Transfer, 'bookable_type' => $this->hub->getMorphClass(), 'bookable_id' => $this->hub->id, 'start_date' => '2026-12-01', 'end_date' => '2026-12-06']));

    expect(array_column($sections, 'kind'))->toBe(['stays'])
        ->and($sections[0]['prefill'])->toMatchArray(['check_in' => '2026-12-01', 'check_out' => '2026-12-06']);
});

test('nothing for cancelled or partner bookings, and the booking stays private without its token', function () {
    $hotel = Building::factory()->create(['destination_id' => $this->luxor->id]);
    $room = Room::factory()->create(['building_id' => $hotel->id]);

    expect(recommendations(stayBooking($room, ['status' => BookingStatus::Cancelled])))->toBe([])
        ->and(recommendations(stayBooking($room, ['partner_id' => Partner::factory()->create()->id])))->toBe([]);

    $this->getJson('/api/v1/bookings/'.stayBooking($room)->reference.'/recommendations')->assertNotFound();
});
