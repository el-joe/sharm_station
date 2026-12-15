<?php

use App\DTOs\Pricing\RoomQuoteRequestData;
use App\Enums\CommissionCategory;
use App\Enums\DiscountType;
use App\Enums\PriceRule;
use App\Enums\RoomAvailabilityStatus;
use App\Enums\RoomPricingMode;
use App\Models\Building;
use App\Models\Partner;
use App\Models\Room;
use App\Models\RoomAvailability;
use App\Models\SeasonPrice;
use App\Services\Pricing\RoomPricingEngine;
use Carbon\CarbonImmutable;

beforeEach(function () {
    $this->travelTo(CarbonImmutable::parse('2026-11-13 10:00'));
    $this->engine = app(RoomPricingEngine::class);
    $this->room = Room::factory()->create(['base_price' => 80, 'min_nights' => 2, 'max_nights' => 10]);
});

function stay(array $overrides = [], ?Partner $partner = null): RoomQuoteRequestData
{
    return RoomQuoteRequestData::fromArray(['check_in' => '2026-12-01', 'check_out' => '2026-12-04', 'adults' => 2, ...$overrides], $partner);
}

test('each night is priced by its own season or the base price', function () {
    SeasonPrice::factory()->between('2026-11-01', '2026-12-19', 'High season')->create([
        'priceable_type' => 'room',
        'priceable_id' => $this->room->id,
        'adult_price' => null,
        'price_per_night' => 100,
    ]);

    $quote = $this->engine->quote($this->room, stay(['check_in' => '2026-12-18', 'check_out' => '2026-12-21']));

    expect($quote->isValid())->toBeTrue()
        ->and(collect($quote->lines)->pluck('total')->all())->toBe([100.0, 100.0, 80.0])
        ->and($quote->retailTotal)->toBe(280.0)
        ->and($quote->seasonName)->toBe('High season')
        ->and($quote->context['nights'])->toBe(3);
});

test('a date price override wins over the season', function () {
    RoomAvailability::factory()->for($this->room)->create(['date' => '2026-12-02', 'status' => RoomAvailabilityStatus::Open, 'price_override' => 120]);

    $quote = $this->engine->quote($this->room, stay());

    expect($quote->retailTotal)->toBe(280.0);
});

test('minimum and maximum nights are enforced', function () {
    expect($this->engine->quote($this->room, stay(['check_out' => '2026-12-02']))->errors['check_out'])
        ->toContain('This room requires a minimum stay of 2 nights.')
        ->and($this->engine->quote($this->room, stay(['check_out' => '2026-12-15']))->errors['check_out'])
        ->toContain('This room allows a maximum stay of 10 nights.');
});

test('room capacity is enforced', function () {
    $quote = $this->engine->quote($this->room, stay(['adults' => 3, 'children' => 1, 'child_ages' => [5]]));

    expect($quote->errors['adults'])->toContain('This room sleeps at most 2 adults.')
        ->toContain('Room exceeds its capacity of 3.');
});

test('booked or closed nights make the room unavailable', function () {
    RoomAvailability::factory()->for($this->room)->create(['date' => '2026-12-02', 'status' => RoomAvailabilityStatus::Booked]);

    expect($this->engine->quote($this->room, stay())->errors['check_in'])->toContain('This room is not available on 2 Dec 2026.');
});

test('the tax included flag is passed through and no tax line is added', function () {
    $quote = $this->engine->quote($this->room, stay());

    expect($quote->context['tax_included'])->toBeTrue()
        ->and($quote->linesOfType('tax'))->toBe([])
        ->and($quote->retailTotal)->toBe(240.0);
});

test('a building without taxes included adds the tax per night as a separate line', function () {
    $room = Room::factory()->for(Building::factory()->taxesExcluded(6.5))->create(['base_price' => 80]);

    $quote = $this->engine->quote($room, stay());

    expect($quote->context['tax_included'])->toBeFalse()
        ->and($quote->linesOfType('tax')[0]->total)->toBe(19.5)
        ->and($quote->retailTotal)->toBe(259.5);
});

test('per person rooms charge every guest with child band discounts', function () {
    $room = Room::factory()->create(['pricing_mode' => RoomPricingMode::PerPerson, 'base_price' => 50, 'min_nights' => 1]);
    $policy = $room->childPolicy()->create(['adult_from_age' => 12]);
    $policy->bands()->create(['min_age' => 4, 'max_age' => 11, 'discount_type' => DiscountType::Percent, 'discount_value' => 50]);

    $quote = $this->engine->quote($room->fresh(), stay(['check_out' => '2026-12-02', 'children' => 1, 'child_ages' => [8]]));

    expect($quote->retailTotal)->toBe(125.0);
});

test('per room rooms charge children by the accommodation children policy', function () {
    $room = Room::factory()->create(['pricing_mode' => RoomPricingMode::PerRoom, 'base_price' => 100, 'max_adults' => 2, 'max_children' => 3, 'max_total' => 5, 'min_nights' => 1]);
    $policy = $room->building->childPolicy()->create(['adult_from_age' => 12]);
    $policy->bands()->createMany([
        ['min_age' => 0, 'max_age' => 3, 'discount_type' => DiscountType::Free],
        ['min_age' => 4, 'max_age' => 8, 'discount_type' => DiscountType::FixedPrice, 'discount_value' => 20],
        ['min_age' => 9, 'max_age' => 11, 'discount_type' => DiscountType::Percent, 'discount_value' => 50],
    ]);

    $quote = $this->engine->quote($room->fresh(), stay(['check_out' => '2026-12-03', 'children' => 3, 'child_ages' => [2, 6, 10]]));

    expect($quote->errors)->toBe([])
        ->and(collect($quote->linesOfType('child'))->map(fn ($line) => [$line->label, $line->quantity, $line->unitPrice])->all())->toBe([
            ['Child 4-8 years', 2, 20.0],
            ['Child 9-11 years', 2, 25.0],
        ])
        ->and($quote->retailTotal)->toBe(290.0);
});

test('a USD accommodation converts its child fixed prices to EUR', function () {
    seedCurrencies();
    $room = Room::factory()->create(['pricing_mode' => RoomPricingMode::PerRoom, 'base_price' => 108, 'max_adults' => 2, 'max_children' => 1, 'max_total' => 3, 'min_nights' => 1]);
    $room->building->update(['price_currency' => 'USD']);
    $policy = $room->building->childPolicy()->create(['adult_from_age' => 12]);
    $policy->bands()->create(['min_age' => 4, 'max_age' => 8, 'discount_type' => DiscountType::FixedPrice, 'discount_value' => 21.6]);

    $quote = $this->engine->quote($room->fresh(), stay(['check_out' => '2026-12-02', 'children' => 1, 'child_ages' => [6]]));

    expect($quote->retailTotal)->toBe(120.0);
});

test('partners pay the customer price for accommodation (no commission)', function () {
    $partner = Partner::factory()->create();
    partnerOverride($partner, CommissionCategory::SingleDayTrips, 30);

    $quote = $this->engine->quote($this->room, stay(partner: $partner));

    expect($quote->partnerTotal)->toBe($quote->retailTotal)
        ->and($quote->commissionAmount)->toBe(0.0)
        ->and($quote->priceRule)->toBe(PriceRule::None)
        ->and($quote->depositAmount)->toBe(round($quote->retailTotal * 0.3, 2));
});

test('partners cannot book more than 10 rooms in one booking and are told to contact the agency', function () {
    $partner = Partner::factory()->create();
    $room = Room::factory()->create(['base_price' => 80, 'min_nights' => 1, 'units' => 20]);
    $rooms = array_fill(0, 11, ['room_id' => $room->id, 'adults' => 1]);

    $partnerQuote = $this->engine->quoteRooms(Room::query()->whereKey($room->id)->get(), stay(['check_out' => '2026-12-02', 'adults' => 11, 'rooms' => $rooms], $partner));
    $customerQuote = $this->engine->quoteRooms(Room::query()->whereKey($room->id)->get(), stay(['check_out' => '2026-12-02', 'adults' => 11, 'rooms' => $rooms]));

    expect($partnerQuote->errors['rooms'][0])->toContain('at most 10 rooms')->toContain('WhatsApp')
        ->and($customerQuote->errors['rooms'])->toBe(['Choose at most 10 rooms.']);
});

test('contract children policy: 1st child free, 2nd child of 6-11 pays half (children numbered from the oldest)', function () {
    $room = Room::factory()->create(['pricing_mode' => RoomPricingMode::PerPerson, 'base_price' => 50, 'max_adults' => 2, 'max_children' => 2, 'max_total' => 4, 'min_nights' => 1]);
    $policy = $room->building->childPolicy()->create(['adult_from_age' => 12]);
    $policy->bands()->createMany([
        ['child_position' => 1, 'min_age' => 0, 'max_age' => 11, 'discount_type' => DiscountType::Free],
        ['child_position' => 2, 'min_age' => 0, 'max_age' => 5, 'discount_type' => DiscountType::Free],
        ['child_position' => 2, 'min_age' => 6, 'max_age' => 11, 'discount_type' => DiscountType::Percent, 'discount_value' => 50],
    ]);

    $twoOlder = $this->engine->quote($room->fresh(), stay(['check_out' => '2026-12-02', 'children' => 2, 'child_ages' => [7, 10]]));
    $oneYoung = $this->engine->quote($room->fresh(), stay(['check_out' => '2026-12-02', 'children' => 2, 'child_ages' => [3, 10]]));

    expect($twoOlder->retailTotal)->toBe(125.0)
        ->and($oneYoung->retailTotal)->toBe(100.0);
});

test('partners cannot book inside the accommodation release period; customers can', function () {
    $partner = Partner::factory()->create();
    $room = Room::factory()->create(['base_price' => 80, 'min_nights' => 1]);
    $room->building->update(['release_days' => 21]);
    $rooms = Room::query()->whereKey($room->id)->get();

    $soon = stay(['check_in' => '2026-11-20', 'check_out' => '2026-11-22', 'rooms' => [['room_id' => $room->id, 'adults' => 2]]], $partner);
    $later = stay(['check_in' => '2026-12-20', 'check_out' => '2026-12-22', 'rooms' => [['room_id' => $room->id, 'adults' => 2]]], $partner);
    $customer = stay(['check_in' => '2026-11-20', 'check_out' => '2026-11-22', 'rooms' => [['room_id' => $room->id, 'adults' => 2]]]);

    expect($this->engine->quoteRooms($rooms, $soon)->errors['check_in'][0])->toContain('21 days')
        ->and($this->engine->quoteRooms($rooms, $later)->errors)->not->toHaveKey('check_in')
        ->and($this->engine->quoteRooms($rooms, $customer)->errors)->not->toHaveKey('check_in');
});
