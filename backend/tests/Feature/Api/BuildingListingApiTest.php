<?php

use App\Enums\BuildingType;
use App\Enums\RoomAvailabilityStatus;
use App\Enums\RoomType;
use App\Models\Building;
use App\Models\Destination;
use App\Models\Room;
use App\Models\RoomAvailability;
use App\Models\SeasonPrice;
use App\Models\Setting;
use Carbon\CarbonImmutable;

beforeEach(function () {
    $this->travelTo(CarbonImmutable::parse('2026-11-13 10:00'));
    seedCurrencies();
    $this->sharm = Destination::factory()->create(['slug' => 'sharm']);
    $this->hotel = Building::factory()->for($this->sharm)->create([
        'name' => ['en' => 'Hotel Coral Bay', 'it' => 'Hotel Coral Bay'],
        'stars' => 5,
        'description' => ['en' => '<p>Beachfront hotel with a private reef.</p>', 'it' => '<p>Hotel sul mare con barriera privata.</p>'],
        'amenities' => ['wifi', 'pool'],
        'free_cancellation_hours' => 48,
    ]);
    $this->hotelDouble = Room::factory()->for($this->hotel)->create(['room_type' => RoomType::Double, 'from_price' => 90, 'base_price' => 90, 'sort' => 1]);
    $this->hotelSuite = Room::factory()->for($this->hotel)->create(['room_type' => RoomType::Suite, 'from_price' => 200, 'base_price' => 200, 'sort' => 0]);
    $this->hotelCheapDouble = Room::factory()->for($this->hotel)->create(['room_type' => RoomType::Double, 'from_price' => 70, 'base_price' => 70, 'sort' => 2]);

    $this->villa = Building::factory()->for($this->sharm)->create(['type' => BuildingType::Villa, 'stars' => 3]);
    $this->villaRoom = Room::factory()->for($this->villa)->create(['room_type' => RoomType::Family, 'from_price' => 50, 'base_price' => 50]);
});

test('rooms are grouped under their building with a price list per room type', function () {
    $response = $this->getJson('/api/v1/buildings?sort=stars&locale=it')->assertOk()->assertJsonCount(2, 'data');

    $response
        ->assertJsonPath('data.0.id', $this->hotel->id)
        ->assertJsonPath('data.0.type', 'hotel')
        ->assertJsonPath('data.0.type_label', 'Hotel')
        ->assertJsonPath('data.0.summary', 'Hotel sul mare con barriera privata.')
        ->assertJsonPath('data.0.amenity_labels', ['Wi-Fi', 'Piscina'])
        ->assertJsonPath('data.0.free_cancellation_hours', 48)
        ->assertJsonPath('data.0.rooms_count', 3)
        ->assertJsonPath('data.0.available_count', 3)
        ->assertJsonPath('data.0.from_price.amount_eur', 70)
        ->assertJsonPath('data.0.rooms.*.id', [$this->hotelCheapDouble->id, $this->hotelDouble->id, $this->hotelSuite->id])
        ->assertJsonPath('data.0.room_types', [
            ['room_type' => 'double', 'label' => 'Camera doppia', 'count' => 2, 'from_price' => ['amount_eur' => 70, 'amount' => 70, 'currency' => 'EUR']],
            ['room_type' => 'suite', 'label' => 'Suite', 'count' => 1, 'from_price' => ['amount_eur' => 200, 'amount' => 200, 'currency' => 'EUR']],
        ])
        ->assertJsonPath('data.1.id', $this->villa->id)
        ->assertJsonPath('data.1.type_label', 'Villa')
        ->assertJsonPath('data.1.rooms.0.building.id', $this->villa->id);
});

test('buildings are filtered by type, destination and stars', function () {
    $this->getJson('/api/v1/buildings?type=villa')->assertOk()->assertJsonPath('data.*.id', [$this->villa->id]);
    $this->getJson('/api/v1/buildings?stars=4')->assertOk()->assertJsonPath('data.*.id', [$this->hotel->id]);
    $this->getJson('/api/v1/buildings?destination=luxor')->assertOk()->assertJsonCount(0, 'data');
    $this->getJson('/api/v1/buildings?type=castle')->assertUnprocessable()->assertJsonValidationErrors(['type']);
});

test('buildings are filtered by facilities and guest rating and carry their badge and amenity icons', function () {
    Setting::factory()->create(['key' => 'google_reviews.place.ChIJ-coral', 'value' => ['rating' => 4.6, 'total' => 900]]);
    $this->hotel->update(['google_place_id' => 'ChIJ-coral', 'card_badge' => 'best_seller']);
    $this->villa->update(['amenities' => ['wifi']]);

    $this->getJson('/api/v1/buildings?amenities[]=wifi&amenities[]=pool')->assertOk()
        ->assertJsonPath('data.*.id', [$this->hotel->id])
        ->assertJsonPath('data.0.card_badge', 'best_seller')
        ->assertJsonPath('data.0.amenity_details.0.label', 'Wi-Fi')
        ->assertJsonStructure(['data' => [['amenity_details' => [['label', 'icon']], 'media']]]);
    $this->getJson('/api/v1/buildings?amenities[]=spa')->assertOk()->assertJsonCount(0, 'data');
    // The villa has no Google rating, so a rating filter leaves it out.
    $this->getJson('/api/v1/buildings?rating_min=4.5')->assertOk()->assertJsonPath('data.*.id', [$this->hotel->id]);
    $this->getJson('/api/v1/buildings?rating_min=4.7')->assertOk()->assertJsonCount(0, 'data');
    $this->getJson('/api/v1/buildings?rating_min=9')->assertUnprocessable()->assertJsonValidationErrors(['rating_min']);
});

test('price bounds keep the buildings with a matching room and only those rooms', function () {
    $this->getJson('/api/v1/buildings?price_min=80&price_max=150')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $this->hotel->id)
        ->assertJsonPath('data.0.rooms.*.id', [$this->hotelDouble->id])
        ->assertJsonPath('data.0.from_price.amount_eur', 90);

    $this->getJson('/api/v1/buildings?sort=price_asc')->assertJsonPath('data.*.id', [$this->villa->id, $this->hotel->id]);
    $this->getJson('/api/v1/buildings?sort=price_desc')->assertJsonPath('data.*.id', [$this->hotel->id, $this->villa->id]);
});

test('with dates, buildings with nothing bookable go last and are left out with only_available', function () {
    RoomAvailability::factory()->create(['room_id' => $this->villaRoom->id, 'date' => '2026-12-02', 'status' => RoomAvailabilityStatus::Booked]);
    RoomAvailability::factory()->create(['room_id' => $this->hotelCheapDouble->id, 'date' => '2026-12-01', 'status' => RoomAvailabilityStatus::Closed]);

    $this->getJson('/api/v1/buildings?check_in=2026-12-01&check_out=2026-12-04&guests=2&sort=price_asc')
        ->assertOk()
        ->assertJsonPath('data.*.id', [$this->hotel->id, $this->villa->id])
        ->assertJsonPath('data.0.rooms_count', 3)
        ->assertJsonPath('data.0.available_count', 2)
        ->assertJsonPath('data.0.from_price.amount_eur', 90)
        ->assertJsonPath('data.0.rooms.*.id', [$this->hotelDouble->id, $this->hotelSuite->id, $this->hotelCheapDouble->id])
        ->assertJsonPath('data.0.rooms.2.unavailable_reason', 'closed')
        ->assertJsonPath('data.1.available_count', 0)
        ->assertJsonPath('data.1.from_price.amount_eur', 50)
        ->assertJsonPath('data.1.rooms.0.available', false);

    $this->getJson('/api/v1/buildings?check_in=2026-12-01&check_out=2026-12-04&only_available=1')
        ->assertOk()
        ->assertJsonPath('data.*.id', [$this->hotel->id])
        ->assertJsonPath('data.0.rooms_count', 2);
});

test('buildings are paginated per building with the standard meta', function () {
    $this->getJson('/api/v1/buildings?per_page=1&page=2&type=hotel')->assertOk()->assertJsonCount(0, 'data');

    $this->getJson('/api/v1/buildings?per_page=1&page=2&sort=stars')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $this->villa->id)
        ->assertJsonPath('meta.current_page', 2)
        ->assertJsonPath('meta.last_page', 2)
        ->assertJsonPath('meta.per_page', 1)
        ->assertJsonPath('meta.total', 2)
        ->assertJsonPath('links.prev', url('/api/v1/buildings').'?per_page=1&sort=stars&page=1');

    $this->getJson('/api/v1/buildings?per_page=25')->assertUnprocessable()->assertJsonValidationErrors(['per_page']);
});

test('with dates every room carries its stay price, each night priced by its own season', function () {
    // 2 nights at the base price (70) + 2 nights in the Christmas season (110) = 360, not 4 x the "from" price.
    SeasonPrice::factory()->between('2026-12-20', '2027-01-06', 'Christmas')->create([
        'priceable_type' => 'room',
        'priceable_id' => $this->hotelCheapDouble->id,
        'adult_price' => null,
        'price_per_night' => 110,
    ]);
    $stay = 'check_in=2026-12-18&check_out=2026-12-22&guests=2';

    $this->getJson("/api/v1/buildings?{$stay}")->assertOk()
        ->assertJsonPath('data.0.rooms.0.id', $this->hotelCheapDouble->id)
        ->assertJsonPath('data.0.rooms.0.stay_price.amount_eur', 360);

    $this->getJson("/api/v1/rooms?building={$this->hotel->slug}&{$stay}")->assertOk()
        ->assertJsonPath('data.2.id', $this->hotelCheapDouble->id)
        ->assertJsonPath('data.2.stay_price.amount_eur', 360);

    $this->getJson('/api/v1/buildings')->assertOk()->assertJsonPath('data.0.rooms.0.stay_price', null);
});
