<?php

use App\Enums\BookingType;
use App\Enums\PricingMode;
use App\Enums\TripType;
use App\Enums\UserRole;
use App\Models\ActivityLog;
use App\Models\Addon;
use App\Models\Destination;
use App\Models\Page;
use App\Models\SeasonPrice;
use App\Models\Trip;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    $this->withoutVite();
    $this->admin = staffUser();
    $this->destination = Destination::factory()->create();
});

function perUnitTripPayload(Destination $destination, array $overrides = []): array
{
    return [
        'type' => TripType::SingleDay->value,
        'destination_id' => $destination->id,
        'title' => ['en' => 'Quad bike sunset', 'it' => 'Quad al tramonto'],
        'summary' => ['en' => 'Ride into the desert'],
        'status' => 'published',
        'featured' => '1',
        'private_enabled' => '1',
        'group_enabled' => '0',
        'days' => 1,
        'nights' => 0,
        'pricing_mode' => PricingMode::PerUnit->value,
        'min_persons' => 1,
        'max_persons' => 8,
        'deposit_percent' => 25,
        'unit_options' => [
            'n1' => ['name' => ['en' => 'Single quad', 'it' => 'Quad singolo'], 'seats' => 1, 'price' => 40, 'max_quantity' => 6, 'children_allowed' => '0', 'sort' => 0],
            'n2' => ['name' => ['en' => 'Double quad'], 'seats' => 2, 'price' => 60, 'max_quantity' => 4, 'children_allowed' => '1', 'sort' => 1],
        ],
        'availability' => [
            'private' => ['lead_time_hours' => 12, 'blackout_dates' => '2026-12-25, 2026-12-31'],
            'group' => ['lead_time_hours' => 24, 'weekdays' => ['1', '5'], 'dates' => '', 'blackout_dates' => ''],
        ],
        'itinerary_present' => '1',
        'itinerary' => [
            'd1' => ['title' => ['en' => 'Afternoon ride'], 'items' => [
                'i1' => ['time_from' => '15:00', 'time_to' => '16:00', 'title' => ['en' => 'Briefing'], 'place' => 'Camp'],
                'i2' => ['time_from' => '16:00', 'title' => ['en' => 'Ride to the canyon']],
            ]],
        ],
        'addons_present' => '1',
        'seo' => ['title' => 'Quad bike sunset in Sharm'],
        ...$overrides,
    ];
}

test('the trips list and its DataTables endpoint return trips of the requested scope', function () {
    Trip::factory()->create(['title' => ['en' => 'Snorkel day'], 'slug' => 'snorkel-day']);
    Trip::factory()->nile()->create(['title' => ['en' => 'Luxor to Aswan cruise'], 'slug' => 'nile-cruise']);

    $this->actingAs($this->admin)->get(route('admin.trips.index'))->assertOk()->assertSee('New trip');
    $this->actingAs($this->admin)->get(route('admin.trips.index', ['type' => 'nile']))->assertOk()->assertSee('New Nile trip');

    $response = $this->actingAs($this->admin)->getJson(route('admin.trips.data', ['scope' => 'nile', 'draw' => 1, 'start' => 0, 'length' => 10]));

    $response->assertOk()->assertJsonPath('recordsTotal', 1)->assertJsonPath('draw', 1);
    expect($response->json('data.0.title'))->toContain('Luxor to Aswan cruise');
});

test('a per-unit trip is created with unit options, availability, itinerary and add-ons', function () {
    $addons = Addon::factory()->count(2)->create();

    $response = $this->actingAs($this->admin)->post(route('admin.trips.store'), perUnitTripPayload($this->destination, [
        'addon_ids' => [$addons[1]->id, $addons[0]->id],
    ]));

    $trip = Trip::query()->where('slug', 'quad-bike-sunset')->firstOrFail();
    $response->assertRedirect(route('admin.trips.edit', $trip))->assertSessionHas('success');

    expect($trip->pricing_mode)->toBe(PricingMode::PerUnit)
        ->and($trip->featured)->toBeTrue()
        ->and($trip->seo['title'])->toBe('Quad bike sunset in Sharm')
        ->and($trip->unitOptions)->toHaveCount(2)
        ->and($trip->unitOptions[0]->getTranslations('name'))->toBe(['en' => 'Single quad', 'it' => 'Quad singolo'])
        ->and($trip->unitOptions[0]->children_allowed)->toBeFalse()
        ->and((float) $trip->unitOptions[1]->price)->toBe(60.0)
        ->and((float) $trip->from_price)->toBe(40.0)
        ->and($trip->addons->pluck('id')->all())->toBe([$addons[1]->id, $addons[0]->id]);

    $group = $trip->availabilityRules->firstWhere('booking_type', BookingType::Group);
    $private = $trip->availabilityRules->firstWhere('booking_type', BookingType::Private);
    expect($group->weekdays)->toBe([1, 5])
        ->and($private->blackout_dates)->toBe(['2026-12-25', '2026-12-31'])
        ->and($private->lead_time_hours)->toBe(12);

    $day = $trip->tripDays()->with('items')->first();
    expect($day->day_number)->toBe(1)
        ->and($day->items->pluck('title')->all())->toBe(['Briefing', 'Ride to the canyon']);
});

test('updating a trip updates, reorders and removes unit options', function () {
    $trip = buggyTrip(['destination_id' => $this->destination->id]);
    [$single, $double, $family] = $trip->unitOptions->all();

    $payload = perUnitTripPayload($this->destination, [
        'title' => ['en' => 'Desert buggy safari'],
        'slug' => 'desert-buggy-safari',
        'unit_options' => [
            'a' => ['id' => $family->id, 'name' => ['en' => 'Family buggy'], 'seats' => 4, 'price' => 95, 'max_quantity' => 5, 'children_allowed' => '1', 'sort' => 0],
            'b' => ['id' => $single->id, 'name' => ['en' => 'Single buggy'], 'seats' => 1, 'price' => 36, 'max_quantity' => 4, 'children_allowed' => '0', 'sort' => 1],
        ],
    ]);

    $this->actingAs($this->admin)->put(route('admin.trips.update', $trip), $payload)->assertSessionHasNoErrors()->assertRedirect();

    $options = $trip->fresh()->unitOptions;
    expect($options->pluck('id')->all())->toBe([$family->id, $single->id])
        ->and((float) $options[0]->price)->toBe(95.0)
        ->and($options->contains('id', $double->id))->toBeFalse();
});

test('a per-unit trip needs at least one unit option and ignores partner prices', function () {
    $this->actingAs($this->admin)
        ->post(route('admin.trips.store'), perUnitTripPayload($this->destination, ['unit_options' => []]))
        ->assertSessionHasErrors(['unit_options' => 'Add at least one unit option for a per-unit trip.']);

    $this->actingAs($this->admin)
        ->post(route('admin.trips.store'), perUnitTripPayload($this->destination, ['unit_options' => [
            ['name' => ['en' => 'Single'], 'seats' => 1, 'price' => 30, 'partner_price' => 45, 'max_quantity' => 3],
        ]]))
        ->assertSessionDoesntHaveErrors('unit_options.0.partner_price');

    $this->actingAs($this->admin)
        ->post(route('admin.trips.store'), perUnitTripPayload($this->destination, ['private_enabled' => '0', 'group_enabled' => '0']))
        ->assertSessionHasErrors(['private_enabled' => 'Enable at least one booking type (private or group).']);
});

test('editors can edit content but their price input is ignored', function () {
    $trip = buggyTrip(['destination_id' => $this->destination->id, 'deposit_percent' => 30]);

    $payload = perUnitTripPayload($this->destination, [
        'title' => ['en' => 'Renamed buggy safari'],
        'slug' => 'desert-buggy-safari',
        'deposit_percent' => 1,
        'price_currency' => 'USD',
        'pricing_mode' => PricingMode::PerPerson->value,
        'unit_options' => [['name' => ['en' => 'Hacked'], 'seats' => 1, 'price' => 1, 'max_quantity' => 1]],
    ]);

    $this->actingAs(staffUser(UserRole::Editor))->put(route('admin.trips.update', $trip), $payload)->assertSessionHasNoErrors();

    $trip->refresh();
    expect((string) $trip->title)->toBe('Renamed buggy safari')
        ->and((float) $trip->deposit_percent)->toBe(30.0)
        ->and($trip->price_currency)->toBe('EUR')
        ->and($trip->pricing_mode)->toBe(PricingMode::PerUnit)
        ->and($trip->unitOptions)->toHaveCount(3);
});

test('the price list rejects overlapping seasons with the exact message on the offending row', function () {
    $trip = buggyTrip(['destination_id' => $this->destination->id]);
    $option = $trip->unitOptions->first();

    $response = $this->actingAs($this->admin)
        ->from(route('admin.trips.edit', $trip))
        ->put(route('admin.trips.update', $trip), tripForm($trip, ['seasons' => [
            'n1' => ['name' => ['en' => 'High season'], 'starts_on' => '2026-11-01', 'ends_on' => '2026-12-19', 'is_active' => '1', 'recurring_yearly' => '0',
                'unit_prices' => [$option->id => 40]],
            'n2' => ['name' => ['en' => 'Christmas & New Year'], 'starts_on' => '2026-12-15', 'ends_on' => '2027-01-06', 'is_active' => '1', 'recurring_yearly' => '0',
                'unit_prices' => [$option->id => 45]],
        ]]));

    $response->assertRedirect(route('admin.trips.edit', $trip))
        ->assertSessionHasErrors(['seasons.1.starts_on' => '“Christmas & New Year” overlaps “High season” on 15–19 Dec 2026.']);

    expect(SeasonPrice::query()->count())->toBe(0);

    $this->actingAs($this->admin)->get(route('admin.trips.edit', $trip))->assertOk();
});

test('the price list saves, updates and deletes seasons and refreshes the from price', function () {
    $trip = buggyTrip(['destination_id' => $this->destination->id]);
    $option = $trip->unitOptions->first();
    $old = SeasonPrice::factory()->for($trip, 'priceable')->between('2027-01-07', '2027-03-31', 'Low season')->create();
    $removed = SeasonPrice::factory()->for($trip, 'priceable')->between('2027-04-01', '2027-06-30', 'Spring')->create();

    $this->actingAs($this->admin)->put(route('admin.trips.update', $trip), tripForm($trip, ['seasons' => [
        ['id' => $old->id, 'name' => ['en' => 'Low season', 'it' => 'Bassa stagione'], 'starts_on' => '2027-01-07', 'ends_on' => '2027-03-31', 'is_active' => '1', 'recurring_yearly' => '1',
            'unit_prices' => [$option->id => 25]],
        ['name' => ['en' => 'Christmas'], 'starts_on' => '2026-12-20', 'ends_on' => '2027-01-06', 'is_active' => '1', 'recurring_yearly' => '0',
            'unit_prices' => [$option->id => 45]],
    ]]))->assertSessionHasNoErrors()->assertRedirect(route('admin.trips.edit', $trip).'#tab-pricing');

    $seasons = SeasonPrice::query()->orderBy('starts_on')->get();
    expect($seasons)->toHaveCount(2)
        ->and(SeasonPrice::query()->find($removed->id))->toBeNull()
        ->and($old->fresh()->recurring_yearly)->toBeTrue()
        ->and($old->fresh()->unitPriceFor($option->id))->toBe(25.0)
        ->and((float) $trip->fresh()->from_price)->toBe(25.0);

    // The save is in the activity log (A7).
    expect(ActivityLog::query()->where('subject_type', 'trip')->where('subject_id', $trip->id)->latest('id')->first())
        ->description->toBe('Price matrix of trip “'.$trip->title.'” saved')
        ->properties->toMatchArray(['seasons' => 2]);
});

test('editors cannot change the price list', function () {
    $trip = buggyTrip(['destination_id' => $this->destination->id]);

    $season = SeasonPrice::factory()->for($trip, 'priceable')->create();

    $this->actingAs(staffUser(UserRole::Editor))->put(route('admin.trips.update', $trip), tripForm($trip, ['seasons' => []], ['adult_from_age' => 9]))->assertSessionHasNoErrors();
    $this->postJson(route('admin.trips.price-check', $trip), [])->assertForbidden();

    expect(SeasonPrice::query()->find($season->id))->not->toBeNull()
        ->and($trip->fresh()->childPolicy?->adult_from_age)->not->toBe(9);
});

test('a trip can be deleted', function () {
    $trip = Trip::factory()->create();

    $this->actingAs($this->admin)->delete(route('admin.trips.destroy', $trip))->assertRedirect(route('admin.trips.index'));

    expect(Trip::query()->find($trip->id))->toBeNull();
});

test('the trip editor saves the unit label, FAQ, what to bring, guide languages and cancellation text', function () {
    $this->actingAs($this->admin)->post(route('admin.trips.store'), perUnitTripPayload($this->destination, [
        'unit_label' => ['en' => 'quad', 'it' => 'quad'],
        'what_to_bring_lines' => ['en' => "Sunglasses\r\n\r\nScarf ", 'it' => "Occhiali da sole\nFoulard"],
        'guide_languages_present' => '1',
        'guide_languages' => ['en', 'it', 'de'],
        'cancellation_policy' => ['en' => 'Free up to 24 hours before.', 'it' => 'Gratis fino a 24 ore prima.'],
        'faq_present' => '1',
        'faq_rows' => [
            'n1' => ['question' => ['en' => 'Is a licence needed?', 'it' => 'Serve la patente?'], 'answer' => ['en' => 'No.', 'it' => 'No.']],
            'n2' => ['question' => ['en' => 'Helmets?', 'it' => ''], 'answer' => ['en' => 'Included.', 'it' => '']],
        ],
    ]))->assertSessionHasNoErrors();

    $trip = Trip::query()->latest('id')->first();
    expect($trip->getTranslations('unit_label'))->toBe(['en' => 'quad', 'it' => 'quad'])
        ->and($trip->getTranslations('what_to_bring'))->toBe(['en' => ['Sunglasses', 'Scarf'], 'it' => ['Occhiali da sole', 'Foulard']])
        ->and($trip->guide_languages)->toBe(['en', 'it', 'de'])
        ->and($trip->translate('cancellation_policy', 'it'))->toBe('Gratis fino a 24 ore prima.')
        ->and($trip->getTranslations('faq')['en'])->toHaveCount(2)
        ->and($trip->getTranslations('faq')['it'])->toEqual([['question' => 'Serve la patente?', 'answer' => 'No.']]);

    $this->actingAs($this->admin)->get(route('admin.trips.edit', $trip))->assertOk()->assertSee('Serve la patente?')->assertSee('Occhiali da sole');

    $this->actingAs($this->admin)->put(route('admin.trips.update', $trip), perUnitTripPayload($this->destination, [
        'slug' => $trip->slug, 'faq_present' => '1', 'faq_rows' => ['n1' => ['question' => ['en' => 'Only a question'], 'answer' => ['en' => '']]],
        'guide_languages_present' => '1', 'guide_languages' => ['xx'],
    ]))->assertSessionHasErrors(['faq.en.0.answer', 'guide_languages.0']);
});

test('trip photos, highlights and included lists are managed from the editor and served by the API', function () {
    Storage::fake('public');
    $this->actingAs($this->admin)->post(route('admin.trips.store'), perUnitTripPayload($this->destination, [
        'highlights_lines' => ['en' => "Sunset ride\n\nBedouin tea", 'it' => ''],
        'included_lines' => ['en' => 'Helmet'],
        'cover_image_file' => UploadedFile::fake()->image('cover.jpg', 1200, 800),
        'gallery_files' => [UploadedFile::fake()->image('a.jpg'), UploadedFile::fake()->image('b.png')],
    ]))->assertSessionHasNoErrors();

    $trip = Trip::query()->firstOrFail();
    expect($trip->cover_image)->toStartWith('/storage/trips/')
        ->and($trip->getTranslations('highlights'))->toBe(['en' => ['Sunset ride', 'Bedouin tea']])
        ->and($trip->getTranslations('included'))->toBe(['en' => ['Helmet']])
        ->and($trip->media)->toHaveCount(2);
    Storage::disk('public')->assertExists(substr($trip->cover_image, strlen('/storage/')));

    $this->getJson("/api/v1/trips/{$trip->slug}")->assertOk()
        ->assertJsonPath('data.media.0.path', $trip->media[0]->path)
        ->assertJsonPath('data.highlights', ['Sunset ride', 'Bedouin tea']);

    // A save without the gallery editor keeps the photos.
    $this->actingAs($this->admin)->put(route('admin.trips.update', $trip), perUnitTripPayload($this->destination, ['slug' => $trip->slug]))->assertSessionHasNoErrors();
    expect($trip->media()->count())->toBe(2);

    // A page opened before the photos were added (an old tab) shows no rows: saving it keeps them.
    $this->actingAs($this->admin)->put(route('admin.trips.update', $trip), perUnitTripPayload($this->destination, ['slug' => $trip->slug, 'gallery_present' => '1']))->assertSessionHasNoErrors();
    expect($trip->media()->count())->toBe(2);

    // Posted rows set order and alt text; a row the page showed and left out is deleted with its file.
    [$first, $second] = $trip->media->all();
    $this->actingAs($this->admin)->put(route('admin.trips.update', $trip), perUnitTripPayload($this->destination, [
        'slug' => $trip->slug, 'remove_cover_image' => '1',
        'gallery_present' => '1', 'gallery_known' => [$first->id, $second->id], 'gallery' => [['key' => $second->id, 'alt' => ['en' => 'Camp at dusk']]],
        'gallery_files' => [UploadedFile::fake()->image('c.jpg')], 'gallery_new' => [['alt' => ['en' => 'Night sky', 'it' => '']]],
    ]))->assertSessionHasNoErrors();

    $media = $trip->media()->get();
    expect($trip->fresh()->cover_image)->toBeNull()
        ->and($media->pluck('id')->first())->toBe($second->id)
        ->and($media)->toHaveCount(2)
        ->and($media->first()->getTranslations('alt'))->toBe(['en' => 'Camp at dusk'])
        ->and($media->last()->getTranslations('alt'))->toBe(['en' => 'Night sky']);
    Storage::disk('public')->assertMissing(substr($first->path, strlen('/storage/')));

    $this->actingAs($this->admin)->post(route('admin.trips.update', $trip), [...perUnitTripPayload($this->destination), '_method' => 'PUT', 'gallery_files' => [UploadedFile::fake()->create('notes.pdf', 10, 'application/pdf')]])
        ->assertSessionHasErrors('gallery_files.0');
});

test('the trip card badge and features are saved from the editor and served on the trip cards', function () {
    $this->actingAs($this->admin)->post(route('admin.trips.store'), perUnitTripPayload($this->destination, [
        'status' => 'published',
        'card_badge' => 'best_seller',
        'card_features_present' => '1',
        'card_features' => ['hotel_pickup', 'snorkeling'],
    ]))->assertSessionHasNoErrors();

    $trip = Trip::query()->latest('id')->first();
    expect($trip->card_badge?->value)->toBe('best_seller')->and($trip->card_features)->toBe(['hotel_pickup', 'snorkeling']);

    $this->getJson('/api/v1/trips')->assertOk()
        ->assertJsonPath('data.0.card_badge', 'best_seller')
        ->assertJsonPath('data.0.card_features', [
            ['code' => 'hotel_pickup', 'label' => 'Hotel pickup', 'icon' => 'shuttle'],
            ['code' => 'snorkeling', 'label' => 'Snorkeling', 'icon' => 'fish'],
        ]);

    $this->actingAs($this->admin)->put(route('admin.trips.update', $trip), perUnitTripPayload($this->destination, [
        'slug' => $trip->slug, 'card_badge' => 'nope', 'card_features_present' => '1', 'card_features' => ['hotel_pickup', 'snorkeling', 'diving', 'boat_trip'],
    ]))->assertSessionHasErrors(['card_badge', 'card_features']);

    $this->actingAs($this->admin)->put(route('admin.trips.update', $trip), perUnitTripPayload($this->destination, [
        'slug' => $trip->slug, 'card_badge' => '', 'card_features_present' => '1',
    ]))->assertSessionHasNoErrors();

    expect($trip->fresh()->card_badge)->toBeNull()->and($trip->fresh()->card_features)->toBeNull();
});

test('the price currency of a trip is saved from the editor', function () {
    $this->actingAs($this->admin)->post(route('admin.trips.store'), perUnitTripPayload($this->destination, ['price_currency' => 'USD']))->assertSessionHasNoErrors();

    expect(Trip::query()->where('slug', 'quad-bike-sunset')->value('price_currency'))->toBe('USD');

    $this->actingAs($this->admin)->post(route('admin.trips.store'), perUnitTripPayload($this->destination, ['slug' => 'other', 'price_currency' => 'GBP']))
        ->assertSessionHasErrors('price_currency');
});

test('the trip route is saved in order, its first stop becomes the meeting point and the API serves it', function () {
    $payload = perUnitTripPayload($this->destination, [
        'status' => 'published',
        'route_present' => '1',
        'route_stops' => [
            ['kind' => 'pickup', 'name' => ['en' => 'Hotel lobby', 'it' => 'Hall dell\'hotel'], 'lat' => '27.9158', 'lng' => '34.3299'],
            ['kind' => 'stop', 'name' => ['en' => 'Colored Canyon'], 'lat' => '', 'lng' => ''],
            ['kind' => 'dropoff', 'name' => ['en' => 'Hotel'], 'lat' => '', 'lng' => ''],
        ],
    ]);

    $this->actingAs($this->admin)->post(route('admin.trips.store'), $payload)->assertSessionHasNoErrors();
    $trip = Trip::query()->where('slug', 'quad-bike-sunset')->firstOrFail();

    expect(array_column($trip->route_stops, 'kind'))->toBe(['pickup', 'stop', 'dropoff'])
        ->and($trip->getTranslations('meeting_point'))->toBe(['en' => 'Hotel lobby', 'it' => 'Hall dell\'hotel'])
        ->and((float) $trip->lat)->toBe(27.9158);

    $this->getJson("/api/v1/trips/{$trip->slug}?locale=it")->assertOk()
        ->assertJsonPath('data.route_stops.0.name', 'Hall dell\'hotel')
        ->assertJsonPath('data.route_stops.1.lat', null)
        ->assertJsonCount(3, 'data.route_stops');
});

test('a trip can show the Cancellation policy page instead of its own text', function () {
    Page::query()->create(['slug' => 'cancellation-policy', 'title' => ['en' => 'Cancellation policy'], 'body' => ['en' => '<p>Free cancellation up to 24 hours.</p><p>No refund after.</p>']]);
    $trip = buggyTrip(['destination_id' => $this->destination->id, 'status' => 'published', 'cancellation_policy' => ['en' => 'Own text']]);

    $this->getJson("/api/v1/trips/{$trip->slug}")->assertJsonPath('data.cancellation_policy', 'Own text');

    $this->actingAs($this->admin)->put(route('admin.trips.update', $trip), perUnitTripPayload($this->destination, ['slug' => $trip->slug, 'status' => 'published', 'cancellation_from_page' => '1']))->assertSessionHasNoErrors();

    $this->getJson("/api/v1/trips/{$trip->slug}")
        ->assertJsonPath('data.cancellation_policy', "Free cancellation up to 24 hours.\nNo refund after.")
        ->assertJsonPath('data.cancellation_policy_page', true);
});

test('errors on newly added itinerary rows and route stops show next to their fields', function (): void {
    $trip = snorkellingTrip();
    $this->actingAs(staffUser(UserRole::SuperAdmin));

    $this->followingRedirects()->from(route('admin.trips.edit', $trip))->put(route('admin.trips.update', $trip), tripForm($trip, null, [
        'itinerary_present' => 1,
        'itinerary' => ['n17' => ['title' => ['en' => 'Day one'], 'items' => ['n18' => ['title' => ['en' => '']]]]],
        'route_stops' => ['n19' => ['name' => ['en' => ''], 'kind' => 'stop']],
    ]))
        ->assertSee('The timeline item title field is required.')
        ->assertSee('The stop name field is required.');
});

test('the meta title and description are edited per language and served in the visitor language', function (): void {
    $trip = snorkellingTrip(['seo' => ['title' => 'Old', 'locales' => ['it' => ['keywords' => ['snorkeling']]]]]);

    $this->actingAs(staffUser(UserRole::SuperAdmin))->put(route('admin.trips.update', $trip), tripForm($trip, null, [
        'seo' => ['title' => 'Snorkelling trip', 'description' => 'By boat.', 'locales' => ['it' => ['meta_title' => 'Gita snorkeling', 'meta_description' => '']]],
    ]))->assertSessionHasNoErrors();

    expect($trip->fresh()->seo['locales']['it'])->toBe(['keywords' => ['snorkeling'], 'meta_title' => 'Gita snorkeling', 'meta_description' => null]);

    $this->getJson("/api/v1/trips/{$trip->slug}", ['Accept-Language' => 'it'])
        ->assertJsonPath('data.seo', ['title' => 'Gita snorkeling', 'description' => 'By boat.']);
    $this->getJson("/api/v1/trips/{$trip->slug}")->assertJsonPath('data.seo.title', 'Snorkelling trip');
});

test('free cancellation and partner release are typed in hours, days or months and stored in hours', function (): void {
    $trip = snorkellingTrip();

    $this->actingAs(staffUser(UserRole::SuperAdmin))->put(route('admin.trips.update', $trip), tripForm($trip, null, [
        'free_cancellation_hours' => 2, 'free_cancellation_hours_unit' => 24, 'release_hours' => 6, 'release_hours_unit' => 1,
    ]))->assertSessionHasNoErrors();

    expect($trip->fresh()->free_cancellation_hours)->toBe(48)->and($trip->fresh()->release_hours)->toBe(6);
    // Shown again in the largest unit that fits: 48 hours reads "2 days".
    expect($this->get(route('admin.trips.edit', $trip))->getContent())->toMatch('/name="free_cancellation_hours"[^>]*value="2"/');
});

test('a trip card shows the own badge text of the visitor language', function (): void {
    $trip = snorkellingTrip();

    $this->actingAs(staffUser(UserRole::SuperAdmin))->put(route('admin.trips.update', $trip), tripForm($trip, null, [
        'card_badge_text' => ['en' => 'Family favourite', 'it' => 'Per famiglie'],
    ]))->assertSessionHasNoErrors();

    $this->getJson("/api/v1/trips/{$trip->slug}?locale=it")->assertJsonPath('data.card_badge_text', 'Per famiglie');
    $this->getJson("/api/v1/trips/{$trip->slug}")->assertJsonPath('data.card_badge_text', 'Family favourite');
});

test('a trip has its own Italian slug: both slugs open it and each language links to its own', function (): void {
    $trip = snorkellingTrip();
    $other = snorkellingTrip(['slug' => 'quad-safari']);
    $admin = staffUser(UserRole::SuperAdmin);

    $this->actingAs($admin)->put(route('admin.trips.update', $trip), tripForm($trip, null, ['slug_it' => 'Snorkeling a Ras Mohammed']))->assertSessionHasNoErrors();

    $this->getJson('/api/v1/trips/snorkeling-a-ras-mohammed?locale=it')->assertOk()
        ->assertJsonPath('data.slug', 'snorkeling-a-ras-mohammed')
        ->assertJsonPath('data.slugs', ['en' => $trip->slug, 'it' => 'snorkeling-a-ras-mohammed']);
    $this->getJson("/api/v1/trips/{$trip->slug}?locale=it")->assertOk()->assertJsonPath('data.slug', 'snorkeling-a-ras-mohammed');
    $this->getJson('/api/v1/trips/snorkeling-a-ras-mohammed')->assertOk()->assertJsonPath('data.slug', $trip->slug);

    // A slug of one language cannot be the slug of another trip in either language.
    $this->actingAs($admin)->put(route('admin.trips.update', $other), tripForm($other, null, ['slug_it' => $trip->slug]))->assertSessionHasErrors('slug_it');
    $this->actingAs($admin)->put(route('admin.trips.update', $other), tripForm($other, null, ['slug' => 'snorkeling-a-ras-mohammed']))->assertSessionHasErrors('slug');
});
