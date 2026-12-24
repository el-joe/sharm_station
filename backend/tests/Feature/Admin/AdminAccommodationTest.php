<?php

use App\Enums\BuildingCardBadge;
use App\Enums\RoomAvailabilityStatus;
use App\Enums\UserRole;
use App\Models\Building;
use App\Models\Destination;
use App\Models\Room;
use App\Models\RoomAvailability;
use App\Models\SeasonPrice;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    $this->withoutVite();
    $this->admin = staffUser();
    $this->destination = Destination::factory()->create();
});

function buildingPayload(Destination $destination, array $overrides = []): array
{
    return [
        'name' => ['en' => 'Hotel Nile View', 'it' => 'Hotel Vista Nilo'],
        'type' => 'hotel',
        'destination_id' => $destination->id,
        'status' => 'published',
        'address' => 'Corniche, Luxor',
        'stars' => 4,
        'amenities' => ['wifi', 'rooftop_terrace'],
        'check_in_from' => '14:00',
        'check_out_until' => '12:00',
        'deposit_percent' => 30,
        'taxes_included' => '1',
        'google_place_id' => 'ChIJ-nile-view',
        ...$overrides,
    ];
}

test('a building is created with taxes included, custom amenity tags and a Google Place ID', function () {
    $this->actingAs($this->admin)->post(route('admin.buildings.store'), buildingPayload($this->destination, ['tax_per_night' => 9]))
        ->assertSessionHasNoErrors();

    $building = Building::query()->where('slug', 'hotel-nile-view')->firstOrFail();
    expect($building->taxes_included)->toBeTrue()
        ->and($building->tax_per_night)->toBeNull()
        ->and($building->amenities)->toBe(['wifi', 'rooftop_terrace'])
        ->and($building->google_place_id)->toBe('ChIJ-nile-view');
});

test('turning taxes included off requires and stores the tax per night', function () {
    $building = Building::factory()->create(['destination_id' => $this->destination->id]);

    $this->actingAs($this->admin)
        ->put(route('admin.buildings.update', $building), buildingPayload($this->destination, ['slug' => $building->slug, 'taxes_included' => '0']))
        ->assertSessionHasErrors(['tax_per_night' => 'Enter the tax per night, or switch "Taxes included" on.']);

    $this->actingAs($this->admin)
        ->put(route('admin.buildings.update', $building), buildingPayload($this->destination, ['slug' => $building->slug, 'taxes_included' => '0', 'tax_per_night' => 4.5]))
        ->assertSessionHasNoErrors();

    expect($building->fresh()->taxes_included)->toBeFalse()
        ->and((float) $building->fresh()->tax_per_night)->toBe(4.5);
});

test('a building gets a listing badge and an unknown badge is rejected', function () {
    $building = Building::factory()->for($this->destination)->create();
    $payload = fn (string $badge): array => buildingPayload($this->destination, ['slug' => $building->slug, 'card_badge' => $badge]);

    $this->actingAs($this->admin)->put(route('admin.buildings.update', $building), $payload('great_value'))->assertSessionHasNoErrors();
    expect($building->fresh()->card_badge)->toBe(BuildingCardBadge::GreatValue);

    $this->actingAs($this->admin)->put(route('admin.buildings.update', $building), $payload('cheapest'))->assertSessionHasErrors('card_badge');
});

test('an invalid Google Place ID is rejected', function () {
    $this->actingAs($this->admin)
        ->post(route('admin.buildings.store'), buildingPayload($this->destination, ['google_place_id' => 'bad id <script>']))
        ->assertSessionHasErrors('google_place_id');
});

test('editors cannot change building taxes or deposit', function () {
    $building = Building::factory()->taxesExcluded(5)->create(['destination_id' => $this->destination->id]);

    $this->actingAs(staffUser(UserRole::Editor))
        ->put(route('admin.buildings.update', $building), buildingPayload($this->destination, ['slug' => $building->slug, 'taxes_included' => '1', 'deposit_percent' => 0]))
        ->assertSessionHasNoErrors();

    expect($building->fresh()->taxes_included)->toBeFalse()
        ->and((float) $building->fresh()->tax_per_night)->toBe(5.0)
        ->and((float) $building->fresh()->deposit_percent)->toBe(30.0);
});

test('"Sync now" reads the building reviews through GoogleReviewService', function () {
    config(['services.google.places_key' => 'test-key']);
    Http::fake(['places.googleapis.com/*' => Http::response([
        'rating' => 4.6,
        'userRatingCount' => 120,
        'reviews' => [[
            'name' => 'places/ChIJ-nile-view/reviews/r1',
            'rating' => 5,
            'originalText' => ['text' => 'Lovely terrace', 'languageCode' => 'en'],
            'authorAttribution' => ['displayName' => 'Anna'],
            'publishTime' => '2026-10-01T10:00:00Z',
        ]],
    ])]);
    $building = Building::factory()->create(['google_place_id' => 'ChIJ-nile-view']);

    $this->actingAs($this->admin)->postJson(route('admin.buildings.reviews.sync', $building))
        ->assertOk()
        ->assertJson(['count' => 1, 'message' => 'Synced 1 Google review.']);

    $this->assertDatabaseHas('google_reviews', ['place_id' => 'ChIJ-nile-view', 'author_name' => 'Anna']);
});

test('"Sync now" explains when the building has no Place ID', function () {
    $building = Building::factory()->create(['google_place_id' => null]);

    $this->actingAs($this->admin)->postJson(route('admin.buildings.reviews.sync', $building))
        ->assertUnprocessable()
        ->assertJsonPath('errors.google_place_id.0', 'Save a Google Place ID for this building first.');
});

test('rooms are created and get a price list per night', function () {
    $building = Building::factory()->create();

    $form = [
        'building_id' => $building->id,
        'name' => ['en' => 'Deluxe Nile view'],
        'room_type' => 'double',
        'status' => 'active',
        'max_adults' => 2,
        'max_children' => 1,
        'max_total' => 3,
        'pricing_mode' => 'per_room',
        'base_price' => 85,
        'min_nights' => 2,
        'amenities' => ['wifi'],
    ];
    $this->actingAs($this->admin)->post(route('admin.rooms.store'), $form)->assertSessionHasNoErrors();

    $room = Room::query()->latest('id')->firstOrFail();
    expect((float) $room->base_price)->toBe(85.0)->and($room->min_nights)->toBe(2);

    $this->actingAs($this->admin)->put(route('admin.rooms.update', $room), [...$form, 'pricing' => json_encode(['base' => [], 'seasons' => [
        ['name' => ['en' => 'Winter'], 'starts_on' => now()->addMonth()->toDateString(), 'ends_on' => now()->addMonths(2)->toDateString(), 'is_active' => '1', 'price_per_night' => 60],
    ]])])->assertSessionHasNoErrors();

    expect(SeasonPrice::query()->whereMorphedTo('priceable', $room)->value('price_per_night'))->toEqual('60.00')
        ->and((float) $room->fresh()->from_price)->toBe(60.0);
});

test('the room calendar closes and reopens dates but leaves booked nights alone', function () {
    $room = Room::factory()->create();
    $date = now()->addDays(3)->toDateString();
    $booked = now()->addDays(4)->toDateString();
    RoomAvailability::factory()->create(['room_id' => $room->id, 'date' => $booked, 'status' => RoomAvailabilityStatus::Booked]);

    $this->actingAs($this->admin)->get(route('admin.rooms.calendar', $room))->assertOk()->assertSee('Availability calendar');

    $this->actingAs($this->admin)->postJson(route('admin.rooms.availability.update', $room), ['dates' => [$date], 'status' => 'closed'])
        ->assertOk()->assertJson(['status' => 'closed', 'changed' => 1]);
    expect($room->availability()->where('date', $date)->value('status'))->toBe(RoomAvailabilityStatus::Closed);

    $this->actingAs($this->admin)->postJson(route('admin.rooms.availability.update', $room), ['dates' => [$booked], 'status' => 'closed'])
        ->assertOk()->assertJson(['changed' => 0]);
    expect($room->availability()->where('date', $booked)->value('status'))->toBe(RoomAvailabilityStatus::Booked);

    $this->actingAs($this->admin)->postJson(route('admin.rooms.availability.update', $room), ['dates' => [$date], 'status' => 'open'])
        ->assertOk()->assertJson(['status' => 'open']);
    expect($room->availability()->where('date', $date)->exists())->toBeFalse();

    $this->actingAs($this->admin)->postJson(route('admin.rooms.availability.update', $room), ['dates' => [$date], 'status' => 'booked'])
        ->assertUnprocessable();
});

test('rooms store their extra bed and cot prices and limits', function () {
    $building = Building::factory()->create();
    $fields = [
        'building_id' => $building->id, 'name' => ['en' => 'Family room'], 'room_type' => 'family', 'status' => 'active',
        'max_adults' => 2, 'max_children' => 2, 'max_total' => 4, 'pricing_mode' => 'per_room', 'base_price' => 120, 'min_nights' => 1,
    ];

    $this->actingAs($this->admin)->post(route('admin.rooms.store'), [...$fields, 'max_extra_beds' => 1, 'max_cots' => 1])
        ->assertSessionHasErrors(['extra_bed_price', 'cot_price']);

    $this->post(route('admin.rooms.store'), [...$fields, 'max_extra_beds' => 1, 'extra_bed_price' => 25, 'max_cots' => 2, 'cot_price' => 0])->assertSessionHasNoErrors();

    $room = Room::query()->latest('id')->firstOrFail();
    expect($room->max_extra_beds)->toBe(1)->and((float) $room->extra_bed_price)->toBe(25.0)->and($room->max_cots)->toBe(2)->and((float) $room->cot_price)->toBe(0.0);
    $this->get(route('admin.rooms.edit', $room))->assertOk()->assertSee('Extra beds and cots');
});

test('a building gallery is uploaded, reordered with alt text and served by the API', function () {
    Storage::fake('public');
    $this->actingAs($this->admin)->post(route('admin.buildings.store'), buildingPayload($this->destination, [
        'status' => 'published', 'gallery_present' => '1',
        'gallery_files' => [UploadedFile::fake()->image('pool.jpg'), UploadedFile::fake()->image('lobby.jpg')],
    ]))->assertSessionHasNoErrors();

    $building = Building::query()->firstOrFail();
    [$pool, $lobby] = $building->gallery;
    $this->actingAs($this->admin)->put(route('admin.buildings.update', $building), buildingPayload($this->destination, [
        'slug' => $building->slug, 'status' => 'published', 'gallery_present' => '1',
        'gallery_known' => [0, 1], 'gallery' => [['key' => 1, 'alt' => ['en' => 'Lobby', 'it' => 'Atrio']]],
    ]))->assertSessionHasNoErrors();

    expect($building->fresh()->gallery)->toEqual([['path' => $lobby['path'], 'alt' => ['en' => 'Lobby', 'it' => 'Atrio']]]);
    Storage::disk('public')->assertMissing(substr($pool['path'], strlen('/storage/')));
    $this->getJson("/api/v1/buildings/{$building->slug}")->assertOk()->assertJsonPath('data.media', [['path' => $lobby['path'], 'alt' => 'Lobby']]);
});
