<?php

use App\DTOs\Pricing\QuoteLineData;
use App\Enums\CommissionCategory;
use App\Enums\RoomAvailabilityStatus;
use App\Enums\RoomOptionUnitType;
use App\Enums\RoomStatus;
use App\Enums\TripType;
use App\Enums\UserRole;
use App\Models\Booking;
use App\Models\Building;
use App\Models\Destination;
use App\Models\Package;
use App\Models\Partner;
use App\Models\ProductPrice;
use App\Models\Room;
use App\Models\RoomAvailability;
use App\Models\RoomOption;
use App\Models\Trip;
use App\Services\Pricing\TripPricingEngine;
use Carbon\CarbonImmutable;
use Laravel\Sanctum\Sanctum;

beforeEach(function () {
    $this->travelTo(CarbonImmutable::parse('2026-11-13 10:00'));
    seedCurrencies();
    // Group adult €25 / child €15, bands 0-3 free and 4-11 50 % off; 3 days and 2 nights.
    $this->trip = snorkellingTrip(['type' => TripType::Nile, 'days' => 3, 'nights' => 2, 'slug' => 'nile-cruise-trip']);
    $this->double = RoomOption::factory()->create(['owner_type' => 'trip', 'owner_id' => $this->trip->id, 'name' => ['en' => 'Double room'], 'stars' => 4, 'price' => 60, 'max_adults' => 2, 'max_children' => 1, 'max_total' => 3]);
    $this->suite = RoomOption::factory()->perPerson()->perStay()->create(['owner_type' => 'trip', 'owner_id' => $this->trip->id, 'unit_type' => RoomOptionUnitType::Suite, 'name' => ['en' => 'Family suite'], 'stars' => 5, 'price' => 100, 'max_adults' => 3, 'max_children' => 2, 'max_total' => 4]);
});

function roomTripQuote(array $overrides = []): array
{
    return ['booking_type' => 'group', 'travel_date' => '2026-11-25', 'adults' => 3, ...$overrides];
}

test('cabins are priced per room and per night on top of the trip (SRS 7.1)', function () {
    $this->postJson('/api/v1/trips/nile-cruise-trip/quote', roomTripQuote(['room_options' => [
        ['room_option_id' => $this->double->id, 'adults' => 2],
        ['room_option_id' => $this->double->id, 'adults' => 1],
    ]]))
        ->assertOk()
        ->assertJsonPath('data.total', 75 + 240)
        ->assertJsonPath('data.lines.1.type', 'room')
        ->assertJsonPath('data.lines.1.total', 120)
        ->assertJsonPath('data.lines.1.meta.nights', 2)
        ->assertJsonPath('data.lines.1.meta.room_option_id', $this->double->id);
});

test('per-person rooms price children with the trip age bands, per stay', function () {
    $quote = app(TripPricingEngine::class)->quote($this->trip, quoteRequest([
        'travel_date' => '2026-11-25', 'adults' => 2, 'children' => 1, 'child_ages' => [8],
        'room_options' => [['room_option_id' => $this->suite->id, 'adults' => 2, 'children_ages' => [8]]],
    ]));
    $room = $quote->linesOfType(QuoteLineData::TYPE_ROOM)[0];

    expect($quote->isValid())->toBeTrue()
        ->and($room->total)->toBe(250.0)
        ->and($room->meta['guests'][0])->toMatchArray(['type' => 'child', 'age' => 8, 'price' => 50.0, 'discount' => 50.0]);
});

test('the allocation rules apply to trip rooms: everybody in a room, enough places', function () {
    $this->postJson('/api/v1/trips/nile-cruise-trip/quote', roomTripQuote(['adults' => 4, 'room_options' => [['room_option_id' => $this->double->id, 'adults' => 2]]]))
        ->assertUnprocessable()
        ->assertJsonPath('errors.room_options.0', 'These rooms cannot fit 4 guests, add a room.');

    $this->postJson('/api/v1/trips/nile-cruise-trip/quote', roomTripQuote(['room_options' => [['room_option_id' => $this->suite->id, 'adults' => 2]]]))
        ->assertUnprocessable()
        ->assertJsonPath('errors.room_options.0', 'Every guest must be in a room.');
});

test('room options reject unknown rooms, over-capacity rooms and single-day trips', function () {
    $quote = app(TripPricingEngine::class);

    expect($quote->quote($this->trip, quoteRequest(['travel_date' => '2026-11-25', 'adults' => 3, 'room_options' => [['room_option_id' => 999, 'adults' => 3]]]))->errors['room_options.0.room_option_id'])
        ->toContain('Room option #999 is not available for this trip.')
        ->and($quote->quote($this->trip, quoteRequest(['travel_date' => '2026-11-25', 'adults' => 3, 'room_options' => [['room_option_id' => $this->double->id, 'adults' => 3]]]))->errors['room_options.0.adults'])
        ->toContain('Room 1 sleeps at most 2 adults.');

    $dayTrip = buggyTrip();
    expect($quote->quote($dayTrip, quoteRequest(['travel_date' => '2026-11-25', 'adults' => 1, 'units' => [['unit_option_id' => $dayTrip->unitOptions[0]->id, 'quantity' => 1]], 'room_options' => [['room_option_id' => $this->double->id, 'adults' => 1]]]))->errors['room_options'])
        ->toContain('Rooms can only be added to multi-day products.');
});

test('room prices follow the nationality price matrix (PriceResolver)', function () {
    ProductPrice::factory()->create(['priceable_type' => 'room_option', 'priceable_id' => $this->double->id, 'nationality_group_id' => nationalityGroup('egyptian')->id, 'adult_price' => null, 'child_price' => null, 'price' => 40]);

    $quote = app(TripPricingEngine::class)->quote($this->trip, quoteRequest([
        'travel_date' => '2026-11-25', 'adults' => 2, 'room_options' => [['room_option_id' => $this->double->id, 'adults' => 2]],
    ], nationality: 'EG'));

    expect($quote->linesOfType(QuoteLineData::TYPE_ROOM)[0]->total)->toBe(80.0)
        ->and($quote->linesOfType(QuoteLineData::TYPE_ROOM)[0]->meta['price_source'])->toBe('group_base');
});

test('a partner booking with rooms gets the commission on the rooms and stores them with their guests', function () {
    $partner = Partner::factory()->create();
    partnerOverride($partner, CommissionCategory::NileTrips, 10);
    Sanctum::actingAs($partner->user);

    $response = $this->postJson('/api/v1/partner/bookings', [
        'product_type' => 'trip',
        'slug' => 'nile-cruise-trip',
        'nationality_code' => 'IT',
        ...roomTripQuote(['adults' => 2, 'children' => 1, 'child_ages' => [8]]),
        'room_options' => [['room_option_id' => $this->double->id, 'adults' => 2, 'children_ages' => [8]]],
        'lead' => ['name' => 'Client One', 'email' => 'client@example.com'],
        'travelers' => [
            ['first_name' => 'Client', 'last_name' => 'One', 'type' => 'adult'],
            ['first_name' => 'Second', 'last_name' => 'One', 'type' => 'adult'],
            ['first_name' => 'Kid', 'last_name' => 'One', 'type' => 'child', 'age' => 8],
        ],
    ])->assertCreated();

    $booking = Booking::query()->where('reference', $response->json('data.reference'))->sole();
    $room = $booking->rooms()->sole();

    expect((float) $booking->retail_total)->toBe(25 * 2 + 12.5 + 120.0)
        ->and((float) $booking->partner_total)->toBe(round((25 * 2 + 12.5 + 120.0) * 0.9, 2))
        ->and($room->room_option_id)->toBe($this->double->id)
        ->and((float) $room->partner_total)->toBe(108.0)
        ->and($room->child_ages)->toBe([8])
        ->and($room->guests()->count())->toBe(3);
});

test('the Nile trip detail lists its cabins with the base price', function () {
    $this->getJson('/api/v1/trips/nile-cruise-trip')
        ->assertOk()
        ->assertJsonCount(2, 'data.room_options')
        ->assertJsonPath('data.room_options.0.unit_type', 'room')
        ->assertJsonPath('data.room_options.0.price.amount_eur', 60)
        ->assertJsonPath('data.room_options.0.nights', 2)
        ->assertJsonPath('data.room_options.1.pricing_mode', 'per_person');
});

/**
 * A published 4★ hotel (taxes €5 per night) of the destination with one double room type at €50.
 */
function destinationHotel(Destination $destination, array $room = [], string $name = 'Nile Hotel'): Room
{
    return Room::factory()->for(Building::factory()->taxesExcluded(5)->create(['destination_id' => $destination->id, 'name' => $name]))
        ->create(['name' => ['en' => 'Double'], 'base_price' => 50, 'max_adults' => 2, 'max_children' => 1, 'max_total' => 2, 'units' => 2, 'min_nights' => 1, ...$room]);
}

function multiDayTrip(): Trip
{
    return snorkellingTrip(['type' => TripType::MultiDay, 'days' => 3, 'nights' => 2, 'slug' => 'luxor-three-days']);
}

describe('hotels of the destination', function () {
    test('a multi-day trip sells the hotel rooms of its destination like an accommodation stay', function () {
        $trip = multiDayTrip();
        $room = destinationHotel($trip->destination, ['max_extra_beds' => 1, 'extra_bed_price' => 20]);

        // 2 nights × (€50 + €5 tax) per room, an extra bed for 2 nights, on top of 3 × €25.
        $this->postJson('/api/v1/trips/luxor-three-days/quote', roomTripQuote(['room_options' => [
            ['room_id' => $room->id, 'adults' => 2, 'extra_beds' => 1],
            ['room_id' => $room->id, 'adults' => 1],
        ]]))
            ->assertOk()
            ->assertJsonPath('data.total', 75 + 110 + 40 + 110)
            ->assertJsonPath('data.lines.1.label', 'Nile Hotel · Double (2 ad.)')
            ->assertJsonPath('data.lines.1.meta.dates', ['2026-11-25', '2026-11-26'])
            ->assertJsonPath('data.lines.1.meta.extras_total', 40);

        $this->getJson('/api/v1/trips/luxor-three-days')->assertOk()->assertJsonPath('data.room_options', []);
    });

    test('hotel rooms follow the nationality price matrix, the stay policies and the calendar', function () {
        $trip = multiDayTrip();
        $room = destinationHotel($trip->destination, ['min_nights' => 3]);
        ProductPrice::factory()->create(['priceable_type' => $room->getMorphClass(), 'priceable_id' => $room->id, 'nationality_group_id' => nationalityGroup('egyptian')->id, 'adult_price' => null, 'child_price' => null, 'price_per_night' => 30]);
        $quote = fn () => app(TripPricingEngine::class)->quote($trip, quoteRequest(['travel_date' => '2026-11-25', 'adults' => 2, 'room_options' => [['room_id' => $room->id, 'adults' => 2]]], nationality: 'EG'));

        expect($quote()->errors['room_options'][0])->toContain('requires a minimum stay of 3 nights');

        $room->update(['min_nights' => 1]);
        expect($quote()->isValid())->toBeTrue()
            ->and($quote()->linesOfType(QuoteLineData::TYPE_ROOM)[0]->total)->toBe(70.0);

        RoomAvailability::query()->create(['room_id' => $room->id, 'date' => '2026-11-26', 'unit' => 1, 'status' => RoomAvailabilityStatus::Closed]);
        expect($quote()->errors['room_options'][0])->toContain('not available on 26 Nov 2026');
    });

    test('rooms of another destination, unpublished rooms and hand-made rooms cannot be added to a multi-day trip', function () {
        $trip = multiDayTrip();
        $elsewhere = destinationHotel(Destination::factory()->create());
        $inactive = destinationHotel($trip->destination, ['status' => RoomStatus::Inactive]);
        $retired = RoomOption::factory()->create(['owner_type' => 'trip', 'owner_id' => $trip->id, 'max_adults' => 3, 'max_total' => 3]);

        foreach ([['room_id' => $elsewhere->id], ['room_id' => $inactive->id], ['room_option_id' => $retired->id]] as $selection) {
            $this->postJson('/api/v1/trips/luxor-three-days/quote', roomTripQuote(['adults' => 2, 'room_options' => [[...$selection, 'adults' => 2]]]))->assertUnprocessable();
        }

        $this->postJson('/api/v1/trips/nile-cruise-trip/quote', roomTripQuote(['adults' => 2, 'room_options' => [['room_id' => $elsewhere->id, 'adults' => 2]]]))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['room_options.0.room_id' => 'This hotel is not available for this trip.']);
    });

    test('package stages sell the hotels of their own destination, guests allocated per stage', function () {
        $package = Package::factory()->create(['slug' => 'nile-and-sea', 'days' => 5, 'nights' => 4, 'base_price' => 500, 'base_child_price' => 300]);
        [$luxor, $sea] = Destination::factory()->count(2)->create();
        $package->stages()->create(['destination_id' => $luxor->id, 'position' => 1, 'days' => 3, 'nights' => 3]);
        $package->stages()->create(['destination_id' => $sea->id, 'position' => 2, 'days' => 2, 'nights' => 1]);
        $room = destinationHotel($luxor, ['units' => 1]);
        $seaRoom = destinationHotel($sea, [], 'Sea Hotel');
        $quote = fn (array $body) => $this->postJson('/api/v1/packages/nile-and-sea/quote', ['booking_type' => 'group', 'travel_date' => '2026-11-25', ...$body]);

        // 3 nights × €55 and 1 night × €55 on top of 2 × €500.
        $quote(['adults' => 2, 'room_options' => [['room_id' => $room->id, 'stage_position' => 1, 'adults' => 2], ['room_id' => $seaRoom->id, 'stage_position' => 2, 'adults' => 2]]])
            ->assertOk()
            ->assertJsonPath('data.total', 1220)
            ->assertJsonPath('data.lines.1.label', 'Nile Hotel · Double · Stage 1 · '.$luxor->name.' (2 ad.)')
            ->assertJsonPath('data.lines.1.meta.dates', ['2026-11-25', '2026-11-26', '2026-11-27'])
            ->assertJsonPath('data.lines.2.meta.dates', ['2026-11-28']);

        $quote(['adults' => 3, 'room_options' => [['room_id' => $room->id, 'stage_position' => 1, 'adults' => 2]]])
            ->assertUnprocessable()
            ->assertJsonPath('errors.room_options.0', 'Stage 1 · '.$luxor->name.': These rooms cannot fit 3 guests, add a room.');

        $quote(['adults' => 4, 'room_options' => [['room_id' => $room->id, 'stage_position' => 1, 'adults' => 2], ['room_id' => $room->id, 'stage_position' => 1, 'adults' => 2]]])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('room_options.1.room_id');

        $quote(['adults' => 2, 'room_options' => [['room_id' => $room->id, 'stage_position' => 2, 'adults' => 2]]])->assertUnprocessable();
    });

    test('bookings of a trip and of a package hold the hotel nights, store the room and can be changed', function (string $service) {
        $trip = multiDayTrip();
        $package = Package::factory()->create(['slug' => 'nile-and-sea', 'days' => 3, 'nights' => 2, 'base_price' => 500]);
        $package->stages()->create(['destination_id' => $trip->destination_id, 'position' => 1, 'days' => 3, 'nights' => 2]);
        $room = destinationHotel($trip->destination, ['units' => 1]);
        $position = $service === 'package' ? 1 : null;
        $payload = [
            ...($service === 'package' ? ['service' => 'package', 'package_slug' => 'nile-and-sea'] : ['trip_slug' => 'luxor-three-days']),
            'booking_type' => 'group', 'travel_date' => '2026-11-25', 'adults' => 2,
            'nationality_code' => 'IT', 'lead' => ['name' => 'Giulia Rossi', 'email' => 'giulia@example.com'],
            'travelers' => [['first_name' => 'Giulia', 'last_name' => 'Rossi', 'type' => 'adult'], ['first_name' => 'Paolo', 'last_name' => 'Rossi', 'type' => 'adult']],
            'room_options' => [['room_id' => $room->id, 'stage_position' => $position, 'adults' => 2]],
        ];
        $heldNights = fn (Booking $booking): array => RoomAvailability::query()->where('room_id', $room->id)->where('booking_id', $booking->id)->where('status', RoomAvailabilityStatus::Held)->orderBy('date')->pluck('date')->map->toDateString()->all();

        $this->postJson('/api/v1/bookings', $payload)->assertCreated();
        $booking = Booking::query()->latest('id')->firstOrFail();
        $booked = $booking->rooms()->sole();

        expect($booked->only(['room_id', 'stage_position', 'nights', 'adults']))->toBe(['room_id' => $room->id, 'stage_position' => $position, 'nights' => 2, 'adults' => 2])
            ->and($booked->room_name)->toStartWith('Nile Hotel · Double')
            ->and((float) $booked->total)->toBe(110.0)
            ->and($booked->guests()->count())->toBe(2)
            ->and($heldNights($booking))->toBe(['2026-11-25', '2026-11-26']);

        // The only unit is held: a second booking is refused.
        $this->postJson('/api/v1/bookings', $payload)->assertUnprocessable();

        // Staff move the booking by one day: the hotel follows, its own nights do not block it.
        $this->actingAs(staffUser())->get(route('admin.bookings.edit', $booking))->assertOk()->assertSee("room-{$room->id}-".(int) $position);
        $this->putJson(route('admin.bookings.update', $booking), ['travel_date' => '2026-11-26'])->assertOk();
        expect($booking->rooms()->sole()->room_id)->toBe($room->id)
            ->and($heldNights($booking))->toBe(['2026-11-26', '2026-11-27']);
    })->with(['trip', 'package']);

    test('the admin booking form offers the hotels of the destination', function () {
        $trip = multiDayTrip();
        $room = destinationHotel($trip->destination);
        destinationHotel(Destination::factory()->create(), [], 'Far Hotel');

        $this->actingAs(staffUser())->getJson(route('admin.bookings.product-options', ['type' => 'trip', 'key' => 'luxor-three-days']))
            ->assertOk()
            ->assertJsonCount(1, 'data.room_options')
            ->assertJsonPath('data.room_options.0.id', "room-{$room->id}-0")
            ->assertJsonPath('data.room_options.0.name', 'Nile Hotel · Double');
    });
});

describe('admin', function () {
    beforeEach(fn () => $this->actingAs(staffUser()));

    test('staff add, edit and remove the rooms of a trip and set their price matrix', function () {
        $this->get(route('admin.trips.room-options', $this->trip))->assertOk()->assertSee('Family suite');

        $this->post(route('admin.trips.room-options.store', $this->trip), [
            'name' => ['en' => 'Twin tent'], 'unit_type' => 'tent', 'stars' => 3, 'pricing_mode' => 'per_room', 'price_period' => 'per_stay',
            'price' => 90, 'max_adults' => 2, 'max_children' => 0, 'max_total' => 2, 'max_quantity' => 5, 'is_active' => 1,
        ])->assertRedirect();

        $tent = RoomOption::query()->latest('id')->firstOrFail();
        expect($tent->owner->is($this->trip))->toBeTrue();

        $this->get(route('admin.room-options.edit', $tent))->assertOk()->assertSee('Pick a season, then set what each nationality pays.');
        $this->put(route('admin.room-options.update', $tent), [
            'name' => ['en' => 'Twin tent'], 'unit_type' => 'tent', 'pricing_mode' => 'per_room', 'price_period' => 'per_stay',
            'price' => 90, 'max_adults' => 2, 'max_children' => 0, 'max_total' => 2, 'max_quantity' => 5, 'is_active' => 1,
            'pricing' => json_encode(['base' => [nationalityGroup('egyptian')->id => ['price' => 70]], 'seasons' => []]),
        ])->assertSessionHasNoErrors();
        expect(ProductPrice::query()->where('priceable_type', 'room_option')->where('priceable_id', $tent->id)->value('price'))->toEqual(70);

        $this->put(route('admin.room-options.update', $tent), [
            'name' => ['en' => 'Twin tent'], 'unit_type' => 'tent', 'pricing_mode' => 'per_room', 'price_period' => 'per_stay',
            'price' => 95, 'max_adults' => 3, 'max_children' => 0, 'max_total' => 2, 'max_quantity' => 5,
        ])->assertSessionHasErrors('max_total');

        $this->delete(route('admin.room-options.destroy', $tent))->assertRedirect(route('admin.trips.room-options', $this->trip));
        expect(RoomOption::query()->find($tent->id))->toBeNull();
    });

    test('only Nile trips manage cabins; trips and packages have no room selection', function () {
        $trip = multiDayTrip();
        $package = Package::factory()->create(['days' => 2]);
        $package->stages()->create(['destination_id' => $trip->destination_id, 'position' => 1, 'days' => 2, 'nights' => 2]);

        $this->get(route('admin.trips.edit', $this->trip))->assertOk()->assertSee(route('admin.trips.room-options', $this->trip));
        $this->get(route('admin.trips.edit', $trip))->assertOk()->assertDontSee(route('admin.trips.room-options', $trip));
        $this->get(route('admin.packages.edit', $package))->assertOk()->assertDontSee('Accommodation for this stage')->assertDontSee('room_ids');

        $fields = ['name' => ['en' => 'Room'], 'unit_type' => 'room', 'pricing_mode' => 'per_room', 'price_period' => 'per_night', 'price' => 50, 'max_adults' => 2, 'max_children' => 0, 'max_total' => 2, 'max_quantity' => 5];
        $this->get(route('admin.trips.room-options', $trip))->assertOk()->assertSee('Cabins are only for Nile trips');
        $this->post(route('admin.trips.room-options.store', $trip), $fields)->assertStatus(422);
    });

    test('editors cannot manage room prices', function () {
        $this->actingAs(staffUser(UserRole::Editor))->get(route('admin.trips.room-options', $this->trip))->assertForbidden();
    });
});
