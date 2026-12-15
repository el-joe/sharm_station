<?php

use App\Enums\UserRole;
use App\Mcp\Servers\SharmStationServer;
use App\Mcp\Tools\DescribeCatalogueSchemaTool;
use App\Mcp\Tools\SaveAccommodationTool;
use App\Mcp\Tools\SaveTripTool;
use App\Mcp\Tools\SetChildrenPolicyTool;
use App\Mcp\Tools\SetPriceMatrixTool;
use App\Models\ActivityLog;
use App\Models\Building;
use App\Models\Destination;
use App\Models\NationalityGroup;
use App\Models\Room;
use App\Models\SeasonPrice;
use App\Models\Trip;
use App\Models\User;

function mcpWriter(UserRole $role = UserRole::Agent): User
{
    $user = User::factory()->role($role)->create();

    return $user->withAccessToken($user->createToken('Claude desktop', ['mcp'])->accessToken);
}

/**
 * @return array<string, mixed>
 */
function mcpTripData(Destination $destination, array $overrides = []): array
{
    return [
        'type' => 'single_day',
        'destination_id' => $destination->id,
        'title' => ['en' => 'Giftun island snorkel', 'it' => 'Snorkeling a Giftun'],
        'days' => 1,
        'nights' => 0,
        'pricing_mode' => 'per_person',
        'group_enabled' => true,
        'base_price' => 45,
        'child_price' => 25,
        'min_persons' => 1,
        'deposit_percent' => 25,
        'price_currency' => 'EUR',
        'availability' => ['group' => ['weekdays' => [1, 3, 5]]],
        ...$overrides,
    ];
}

/**
 * @return array<string, mixed>
 */
function mcpRoomData(array $overrides = []): array
{
    return [
        'name' => ['en' => 'Deluxe sea view'],
        'room_type' => 'double',
        'status' => 'active',
        'max_adults' => 2,
        'max_children' => 2,
        'max_total' => 4,
        'units' => 5,
        'pricing_mode' => 'per_room',
        'base_price' => 120,
        'max_extra_beds' => 0,
        'max_cots' => 0,
        'min_nights' => 1,
        ...$overrides,
    ];
}

test('describe_catalogue_schema returns the admin form rules with enum values and option ids', function () {
    $destination = Destination::factory()->create();

    SharmStationServer::actingAs(mcpWriter())->tool(DescribeCatalogueSchemaTool::class)
        ->assertOk()
        ->assertSee('single_day')
        ->assertSee('exists:destinations,id')
        ->assertSee('bands.*.discount_type')
        ->assertStructuredContentPath('options.destinations.0.id', $destination->id);
});

test('save_trip dry run validates and saves nothing; a real save creates a logged draft', function () {
    $destination = Destination::factory()->create();
    $user = mcpWriter();

    SharmStationServer::actingAs($user)->tool(SaveTripTool::class, ['data' => mcpTripData($destination)])
        ->assertOk()
        ->assertStructuredContentPath('dry_run', true);

    expect(Trip::query()->count())->toBe(0);

    SharmStationServer::actingAs($user)->tool(SaveTripTool::class, ['data' => mcpTripData($destination), 'dry_run' => false])
        ->assertOk()
        ->assertStructuredContentPath('action', 'created')
        ->assertStructuredContentPath('status', 'draft');

    $trip = Trip::query()->sole();
    expect($trip->translate('title', 'it'))->toBe('Snorkeling a Giftun')
        ->and(ActivityLog::query()->where('subject_id', $trip->id)->where('causer_id', $user->id)->exists())->toBeTrue();
});

test('save_trip returns the admin validation errors', function () {
    SharmStationServer::actingAs(mcpWriter())->tool(SaveTripTool::class, ['data' => ['type' => 'boat_party']])
        ->assertHasErrors();

    expect(Trip::query()->count())->toBe(0);
});

test('save_accommodation creates a building with rooms, or nothing when a room is invalid', function () {
    $destination = Destination::factory()->create();
    $building = ['name' => ['en' => 'Coral Bay Resort'], 'type' => 'hotel', 'destination_id' => $destination->id, 'deposit_percent' => 30, 'price_currency' => 'EUR', 'taxes_included' => true];

    SharmStationServer::actingAs(mcpWriter())->tool(SaveAccommodationTool::class, [
        'building' => $building, 'rooms' => [mcpRoomData(), mcpRoomData(['max_total' => 0])], 'dry_run' => false,
    ])->assertHasErrors();

    expect(Building::query()->count())->toBe(0);

    SharmStationServer::actingAs(mcpWriter())->tool(SaveAccommodationTool::class, ['building' => $building, 'rooms' => [mcpRoomData()]])
        ->assertOk()
        ->assertStructuredContentPath('dry_run', true);

    expect(Building::query()->count())->toBe(0);

    SharmStationServer::actingAs(mcpWriter())->tool(SaveAccommodationTool::class, ['building' => $building, 'rooms' => [mcpRoomData()], 'dry_run' => false])
        ->assertOk()
        ->assertStructuredContentPath('action', 'created');

    expect(Room::query()->sole()->building_id)->toBe(Building::query()->sole()->id);
});

test('set_price_matrix reads the price fields, rejects overlapping seasons and saves', function () {
    $trip = Trip::factory()->create(['base_price' => 40]);
    $group = NationalityGroup::query()->first() ?? NationalityGroup::factory()->create();
    $season = fn (string $from, string $to): array => ['name' => ['en' => 'High'], 'starts_on' => $from, 'ends_on' => $to, 'is_active' => true, 'adult_price' => 60];

    SharmStationServer::actingAs(mcpWriter())->tool(SetPriceMatrixTool::class, ['product_type' => 'trip', 'id' => $trip->id])
        ->assertOk()
        ->assertSee('adult_price');

    SharmStationServer::actingAs(mcpWriter())->tool(SetPriceMatrixTool::class, [
        'product_type' => 'trip', 'id' => $trip->id, 'seasons' => [$season('2027-07-01', '2027-08-31'), $season('2027-08-15', '2027-09-15')],
    ])->assertHasErrors();

    SharmStationServer::actingAs(mcpWriter())->tool(SetPriceMatrixTool::class, [
        'product_type' => 'trip', 'id' => $trip->id, 'base' => [$group->id => ['adult_price' => 35]], 'seasons' => [$season('2027-07-01', '2027-08-31')], 'dry_run' => false,
    ])->assertOk()->assertStructuredContentPath('dry_run', false);

    expect(SeasonPrice::query()->count())->toBe(1);
});

test('price and children tools need the manage-prices permission', function () {
    $trip = Trip::factory()->create();

    SharmStationServer::actingAs(mcpWriter(UserRole::Editor))->tool(SetPriceMatrixTool::class, ['product_type' => 'trip', 'id' => $trip->id, 'seasons' => [], 'dry_run' => false])
        ->assertHasErrors();
    SharmStationServer::actingAs(mcpWriter(UserRole::Editor))->tool(SetChildrenPolicyTool::class, ['owner_type' => 'trip', 'id' => $trip->id, 'policy' => ['adult_from_age' => 12], 'dry_run' => false])
        ->assertHasErrors();
});

test('set_children_policy saves age bands by child position', function () {
    $trip = Trip::factory()->create();

    SharmStationServer::actingAs(mcpWriter())->tool(SetChildrenPolicyTool::class, [
        'owner_type' => 'trip',
        'id' => $trip->id,
        'policy' => ['children_allowed' => true, 'adult_from_age' => 12, 'bands' => [
            ['min_age' => 0, 'max_age' => 5, 'child_position' => 1, 'discount_type' => 'free'],
            ['min_age' => 6, 'max_age' => 11, 'discount_type' => 'percent', 'discount_value' => 50],
        ]],
        'dry_run' => false,
    ])->assertOk();

    expect($trip->fresh()->childPolicy->bands)->toHaveCount(2)
        ->and($trip->fresh()->childPolicy->bands->first()->child_position)->toBe(1);
});
