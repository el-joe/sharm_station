<?php

use App\Enums\UserRole;
use App\Models\Addon;
use App\Models\Booking;
use App\Models\Building;
use App\Models\Currency;
use App\Models\Destination;
use App\Models\Partner;
use App\Models\Room;
use App\Models\Setting;
use App\Models\Trip;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    $this->withoutVite();
    $this->admin = staffUser();
});

test('every admin screen renders for a super admin', function () {
    seedCurrencies();
    $trip = snorkellingTrip();
    $nile = Trip::factory()->nile()->create();
    $building = Building::factory()->create();
    $room = Room::factory()->for($building)->create();
    $booking = Booking::factory()->create(['partner_id' => Partner::factory()->create()->id]);
    $destination = Destination::factory()->create();
    $addon = Addon::factory()->create();

    $urls = [
        route('admin.dashboard'), route('admin.trips.index'), route('admin.trips.create'), route('admin.trips.create', ['type' => 'nile']),
        route('admin.trips.edit', $trip), route('admin.trips.edit', $nile), route('admin.destinations.index'), route('admin.destinations.create'),
        route('admin.destinations.edit', $destination), route('admin.addons.index'), route('admin.addons.create'), route('admin.addons.edit', $addon),
        route('admin.buildings.index'), route('admin.buildings.create'), route('admin.buildings.edit', $building), route('admin.rooms.index'),
        route('admin.rooms.create'), route('admin.rooms.edit', $room), route('admin.rooms.calendar', [$room, 'month' => '2027-02']),
        route('admin.bookings.index'), route('admin.bookings.show', $booking), route('admin.partners.index'), route('admin.partners.commissions.edit'),
        route('admin.google-reviews.index'), route('admin.currencies.index'), route('admin.settings.edit'),
        route('admin.calendar.index'), route('admin.calendar.index', ['month' => '2027-02', 'building_id' => $building->id]), route('admin.customers.index'),
        route('admin.coupons.index'), route('admin.coupons.create'), route('admin.content.index'), route('admin.content.pages.edit', 'about'),
        route('admin.content.posts.create'), route('admin.content.faq.items.create'), route('admin.users.index'), route('admin.users.create'),
        route('admin.users.edit', $this->admin), route('admin.reports.index'), route('admin.activity.index'),
    ];

    foreach ($urls as $url) {
        $this->actingAs($this->admin)->get($url)->assertOk();
    }

    $this->actingAs($this->admin)->get(route('admin.trips.edit', $nile))->assertSee('Vessel name')->assertDontSee('Cabin deck');
    $this->actingAs($this->admin)->get(route('admin.trips.edit', $trip))->assertDontSee('Vessel name')->assertSee('Private 1–2 pax');
});

test('every DataTables endpoint answers with the DataTables JSON shape', function () {
    Trip::factory()->create();
    Destination::factory()->create();
    Addon::factory()->create();
    Room::factory()->create();
    Partner::factory()->create();

    foreach (['trips', 'destinations', 'addons', 'buildings', 'rooms', 'bookings', 'partners', 'coupons', 'customers', 'users', 'activity', 'content.blog'] as $table) {
        $this->actingAs($this->admin)->getJson(route("admin.{$table}.data", ['draw' => 1, 'start' => 0, 'length' => 10]))
            ->assertOk()->assertJsonStructure(['draw', 'recordsTotal', 'recordsFiltered', 'data']);
    }
});

test('editors do not see price columns or prices in lists', function () {
    Trip::factory()->create(['from_price' => 123.45]);

    $row = $this->actingAs(staffUser(UserRole::Editor))->getJson(route('admin.trips.data', ['draw' => 1, 'start' => 0, 'length' => 10]))->json('data.0');

    expect($row['from_price'])->toBe('—');
    $this->actingAs(staffUser(UserRole::Editor))->get(route('admin.addons.create'))->assertForbidden();
});

test('destinations are created, updated and protected from deletion while in use', function () {
    $this->actingAs($this->admin)->post(route('admin.destinations.store'), ['name' => ['en' => 'Dahab', 'it' => 'Dahab'], 'is_active' => '1', 'sort' => 4])
        ->assertRedirect(route('admin.destinations.index'));
    $destination = Destination::query()->where('slug', 'dahab')->firstOrFail();

    $this->actingAs($this->admin)->put(route('admin.destinations.update', $destination), ['name' => ['en' => 'Dahab Blue Hole'], 'slug' => 'dahab', 'is_active' => '0'])
        ->assertSessionHasNoErrors();
    expect((string) $destination->fresh()->name)->toBe('Dahab Blue Hole')->and($destination->fresh()->is_active)->toBeFalse();

    Trip::factory()->create(['destination_id' => $destination->id]);
    $this->actingAs($this->admin)->delete(route('admin.destinations.destroy', $destination))->assertSessionHasErrors('destination');
    expect(Destination::query()->find($destination->id))->not->toBeNull();
});

test('a destination banner image is uploaded and served with the destination', function () {
    Storage::fake('public');
    $destination = Destination::factory()->create(['slug' => 'dahab']);

    $this->actingAs($this->admin)->put(route('admin.destinations.update', $destination), [
        'name' => ['en' => 'Dahab'], 'slug' => 'dahab', 'is_active' => '1',
        'banner_image_file' => UploadedFile::fake()->image('banner.jpg', 1500, 500),
    ])->assertSessionHasNoErrors();

    $banner = $destination->fresh()->banner_image;
    expect($banner)->not->toBeNull();
    $this->getJson('/api/v1/meta')->assertOk()->assertJsonFragment(['slug' => 'dahab', 'banner_image' => $banner]);
});

test('add-ons are created with booking types and no partner price', function () {
    $this->actingAs($this->admin)->post(route('admin.addons.store'), [
        'name' => ['en' => 'Hotel pick-up'], 'price' => 10, 'partner_price' => 8, 'pricing_basis' => 'per_booking',
        'max_quantity' => 1, 'booking_types' => ['private'], 'is_active' => '1',
    ])->assertRedirect(route('admin.addons.index'));

    $addon = Addon::query()->latest('id')->firstOrFail();
    expect($addon->booking_types)->toBe(['private'])->and((float) $addon->price)->toBe(10.0)
        ->and(array_key_exists('partner_price', $addon->getAttributes()))->toBeFalse();

    $this->actingAs($this->admin)->get(route('admin.addons.edit', $addon))->assertOk()->assertDontSee('Partner price');
});

test('the children policy of an add-on is saved, validated and listed', function () {
    $payload = ['name' => ['en' => 'Marine park fee'], 'price' => 5, 'pricing_basis' => 'per_person', 'max_quantity' => 1, 'is_active' => '1'];

    $this->actingAs($this->admin)->post(route('admin.addons.store'), [...$payload, 'child_free_max_age' => 8, 'child_price' => 2, 'child_max_age' => 8])
        ->assertSessionHasErrors('child_max_age');

    $this->actingAs($this->admin)->post(route('admin.addons.store'), [...$payload, 'child_free_max_age' => 3, 'child_price' => 2, 'child_max_age' => 8])
        ->assertRedirect(route('admin.addons.index'));

    $addon = Addon::query()->latest('id')->firstOrFail();
    expect($addon->child_free_max_age)->toBe(3)->and((float) $addon->child_price)->toBe(2.0)->and($addon->child_max_age)->toBe(8);

    $this->actingAs($this->admin)->get(route('admin.addons.edit', $addon))->assertOk()->assertSee('Children policy');
    $this->actingAs($this->admin)->getJson(route('admin.addons.data'))->assertOk()->assertJsonFragment(['children' => 'Free up to 3 · 2.00 up to 8']);
});

test('currencies and settings are saved through their services', function () {
    seedCurrencies();
    $eur = Currency::query()->where('code', 'EUR')->firstOrFail();
    $egp = Currency::query()->where('code', 'EGP')->firstOrFail();

    $this->actingAs($this->admin)->put(route('admin.currencies.update'), ['currencies' => [
        $eur->id => ['rate_to_eur' => 5, 'margin_percent' => 3, 'is_enabled' => '0'],
        $egp->id => ['rate_to_eur' => 52.5, 'margin_percent' => 1.5, 'is_enabled' => '0', 'is_manual_rate' => '1'],
    ]])->assertRedirect(route('admin.currencies.index'));

    expect((float) $eur->fresh()->rate_to_eur)->toBe(1.0)->and($eur->fresh()->is_enabled)->toBeTrue()
        ->and((float) $egp->fresh()->rate_to_eur)->toBe(52.5)->and($egp->fresh()->is_enabled)->toBeFalse();

    $this->actingAs($this->admin)->put(route('admin.settings.update'), [
        'site_name' => 'Sharm Station Viaggi', 'site_email' => 'info@example.test', 'default_deposit_percent' => 25,
        'hold_minutes' => 45, 'google_place_id' => 'ChIJ-new-place', 'preview_commission' => 12, 'map_provider' => 'google',
    ])->assertRedirect(route('admin.settings.edit'));

    expect(Setting::query()->where('key', 'accommodation.hold_minutes')->value('value'))->toBe(45)
        ->and(Setting::query()->where('key', 'google_reviews.place_id')->value('value'))->toBe('ChIJ-new-place')
        ->and(Setting::query()->where('key', 'site.map_provider')->value('value'))->toBe('google');
    expect(json_encode($this->getJson('/api/v1/meta')->json()))->toContain('"site.map_provider":"google"');

    $this->actingAs($this->admin)->put(route('admin.settings.update'), [
        'site_name' => 'Sharm Station Viaggi', 'default_deposit_percent' => 25, 'hold_minutes' => 45, 'map_provider' => 'bing',
    ])->assertSessionHasErrors('map_provider');
});

test('a destination catalogue PDF is uploaded, served by the API and removed', function () {
    Storage::fake('public');
    $destination = Destination::factory()->create(['slug' => 'dahab', 'is_active' => true]);

    $this->actingAs($this->admin)->put(route('admin.destinations.update', $destination), [
        'name' => ['en' => 'Dahab'], 'slug' => 'dahab', 'is_active' => '1',
        'catalog_pdf_file' => UploadedFile::fake()->create('catalogo.pdf', 500, 'application/pdf'),
    ])->assertSessionHasNoErrors();

    $path = $destination->fresh()->catalog_pdf;
    expect($path)->toStartWith('/storage/destinations/catalogs/');
    $this->getJson('/api/v1/destinations/dahab')->assertJsonPath('data.catalog_pdf', $path);

    $this->actingAs($this->admin)->put(route('admin.destinations.update', $destination), [
        'name' => ['en' => 'Dahab'], 'slug' => 'dahab', 'is_active' => '1', 'catalog_pdf_file' => UploadedFile::fake()->image('x.jpg'),
    ])->assertSessionHasErrors('catalog_pdf_file');

    $this->actingAs($this->admin)->put(route('admin.destinations.update', $destination), ['name' => ['en' => 'Dahab'], 'slug' => 'dahab', 'is_active' => '1', 'remove_catalog_pdf' => '1'])
        ->assertSessionHasNoErrors();
    expect($destination->fresh()->catalog_pdf)->toBeNull();
});
