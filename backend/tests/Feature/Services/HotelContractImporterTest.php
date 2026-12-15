<?php

use App\Enums\PublishStatus;
use App\Models\Building;
use App\Models\Destination;
use App\Models\HotelContract;
use App\Models\Room;
use App\Models\SeasonPrice;
use App\Services\HotelContractImporter;
use Carbon\CarbonImmutable;

beforeEach(function () {
    Destination::factory()->create(['slug' => 'sharm-el-sheikh']);
    $this->importer = app(HotelContractImporter::class);
    $this->today = CarbonImmutable::parse('2026-12-15');
});

test('a dry run reports every contract file and writes nothing', function () {
    $reports = $this->importer->run(false, null, $this->today);

    expect($reports)->toHaveCount(count($this->importer->files()))
        ->and(collect($reports)->pluck('status')->countBy()->all())->toMatchArray(['expired' => 1])
        ->and(Building::query()->count())->toBe(0)
        ->and(HotelContract::query()->count())->toBe(0);
});

test('applying creates draft hotels with marked-up seasons and children policies, and is idempotent', function () {
    $this->importer->run(true, 20, $this->today);

    $sheraton = Building::query()->where('slug', 'sheraton-sharm-resort')->firstOrFail();
    $garden = $sheraton->rooms()->get()->first(fn (Room $room) => str_starts_with((string) $room->name, 'Garden View'));
    $jan = SeasonPrice::query()->where('priceable_type', 'room')->where('priceable_id', $garden->id)->whereDate('starts_on', '2027-01-02')->firstOrFail();

    expect($sheraton->status)->toBe(PublishStatus::Draft)
        ->and((float) $jan->price_per_night)->toBe(58.8) // net 49 + 20 %
        ->and(SeasonPrice::query()->where('priceable_id', $garden->id)->where('priceable_type', 'room')->whereDate('starts_on', '<', '2026-12-28')->count())->toBe(0) // unclear rows skipped
        ->and($sheraton->childPolicy->adult_from_age)->toBe(12)
        ->and($sheraton->free_cancellation_hours)->toBe(48);

    $jaz = Building::query()->where('slug', 'jaz-fanara-resort')->firstOrFail();
    expect($jaz->release_days)->toBe(7)
        ->and($jaz->childPolicy->bands->firstWhere('child_position', 2)->discount_value)->toEqual('50.00');

    $counts = [Building::query()->count(), Room::query()->count(), SeasonPrice::query()->count()];
    $this->importer->run(true, 20, $this->today);

    expect([Building::query()->count(), Room::query()->count(), SeasonPrice::query()->count()])->toBe($counts)
        ->and(HotelContract::query()->count())->toBe(count($this->importer->files()))
        ->and(HotelContract::query()->where('status', 'expired')->whereNull('imported_at')->count())->toBe(1);
});

test('existing data is never overwritten: different values are reported as conflicts', function () {
    $building = Building::factory()->create(['name' => ['en' => 'Jaz Belvedere'], 'free_cancellation_hours' => 72, 'release_days' => 3]);

    $reports = $this->importer->run(true, 0, $this->today);
    $hotel = collect($reports)->firstWhere('file', 'Jaz Belvedere Sum-27 BW till 31.01.pdf')['hotels'][0];

    expect($hotel['match'])->toBe('MATCHED')
        ->and($hotel['building_id'])->toBe($building->id)
        ->and($hotel['fields']['release_days'])->toBe('CONFLICT')
        ->and($building->fresh()->release_days)->toBe(3)
        ->and($building->fresh()->free_cancellation_hours)->toBe(72);
});

test('the command refuses to apply without a markup', function () {
    $this->artisan('hotels:import-contracts --apply')->assertFailed();
    expect(Building::query()->count())->toBe(0);
});
