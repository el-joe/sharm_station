<?php

namespace App\Services;

use App\Enums\BuildingType;
use App\Enums\DiscountType;
use App\Enums\PublishStatus;
use App\Enums\RoomPricingMode;
use App\Enums\RoomStatus;
use App\Enums\RoomType;
use App\Models\Building;
use App\Models\ChildPolicy;
use App\Models\Destination;
use App\Models\HotelContract;
use App\Models\Room;
use App\Models\SeasonPrice;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Imports supplier hotel contracts (net rate sheets transcribed from PDFs, database/data/hotel-contracts/*.json):
 * every file is recorded in hotel_contracts; current contracts create or enrich accommodations.
 *
 * Rules: hotels are matched by normalised name; unmatched hotels are created as DRAFT (never published). Existing
 * populated fields are never overwritten, existing seasons are never changed (overlaps are reported as conflicts).
 * Selling prices = net price x (1 + markup %). Values the system cannot hold (single/triple occupancy rates, gala dinners,
 * meal supplements) stay in the contract record and are reported as NOT_SUPPORTED.
 */
class HotelContractImporter
{
    public const DATA_PATH = 'database/data/hotel-contracts';

    private const FALLBACK_DESTINATION = 'sharm-el-sheikh';

    /**
     * @return list<array<string, mixed>> one report per source file
     */
    public function run(bool $apply, ?float $markupPercent, ?CarbonImmutable $today = null): array
    {
        $today ??= CarbonImmutable::today();
        $reports = [];

        foreach ($this->files() as $path) {
            $contract = json_decode((string) file_get_contents($path), true, flags: JSON_THROW_ON_ERROR);
            $reports[] = $apply
                ? DB::transaction(fn (): array => $this->importFile($contract, true, (float) $markupPercent, $today))
                : $this->importFile($contract, false, (float) $markupPercent, $today);
        }

        return $reports;
    }

    /**
     * @return list<string>
     */
    public function files(): array
    {
        $files = glob(base_path(self::DATA_PATH).'/*.json') ?: [];
        sort($files);

        return $files;
    }

    /**
     * @param  array<string, mixed>  $contract
     * @return array<string, mixed>
     */
    private function importFile(array $contract, bool $apply, float $markup, CarbonImmutable $today): array
    {
        $bookingUntil = isset($contract['booking_window']['to']) ? CarbonImmutable::parse($contract['booking_window']['to']) : null;
        $expired = ($contract['status'] ?? null) === HotelContract::STATUS_EXPIRED || ($bookingUntil !== null && $bookingUntil->lt($today));
        $status = $expired ? HotelContract::STATUS_EXPIRED : HotelContract::STATUS_CURRENT;
        $report = ['file' => $contract['source_file'], 'status' => $status, 'hotels' => []];

        foreach ($contract['hotels'] as $hotel) {
            $report['hotels'][] = $this->importHotel($contract, $hotel, $apply && ! $expired, $markup);
        }

        $report['not_supported'] = array_values(array_filter([
            $this->hasOccupancyRates($contract) ? 'Single / triple occupancy rates (only the double rate per person is imported)' : null,
            $this->hasGalaDinners($contract) ? 'Gala dinner supplements' : null,
            isset($contract['meal_supplements_per_person_night']) || isset($contract['hotels'][0]['meal_supplements_per_person_night']) ? 'Meal plan supplements' : null,
            isset($contract['payment']) ? 'Supplier rooming-list / payment dates (agency side)' : null,
        ]));
        $report['unclear'] = $contract['unclear'] ?? [];

        if ($apply) {
            $first = $report['hotels'][0] ?? [];
            HotelContract::query()->updateOrCreate(['source_file' => $contract['source_file']], [
                'supplier' => $contract['supplier'] ?? null,
                'hotel_name' => implode(', ', array_column($contract['hotels'], 'name')),
                'building_id' => $first['building_id'] ?? null,
                'season' => $contract['season'] ?? null,
                'travel_from' => $contract['travel_period']['from'] ?? null,
                'travel_to' => $contract['travel_period']['to'] ?? null,
                'booking_until' => $bookingUntil?->toDateString(),
                'status' => $status,
                'data' => $contract,
                'report' => $report,
                'extracted_on' => $contract['extracted_at'],
                'imported_at' => $expired ? null : now(),
            ]);
        }

        return $report;
    }

    /**
     * @param  array<string, mixed>  $contract
     * @param  array<string, mixed>  $hotel
     * @return array<string, mixed>
     */
    private function importHotel(array $contract, array $hotel, bool $apply, float $markup): array
    {
        $building = $this->findBuilding($hotel['name']);
        $result = [
            'name' => $hotel['name'],
            'match' => $building !== null ? 'MATCHED' : 'MISSING',
            'building_id' => $building?->id,
            'fields' => [],
            'rooms' => [],
            'children_policy' => null,
            'conflicts' => [],
        ];

        if (! $apply) {
            $result['rooms'] = array_map(fn (array $room): array => ['name' => $room['name'], 'seasons' => count($room['rates']), 'action' => 'would import'], $this->roomsOf($contract, $hotel));

            return $result;
        }

        $building ??= $this->createBuilding($contract, $hotel);
        $result['building_id'] = $building->id;
        $result['fields'] = $this->enrichBuilding($building, $contract);
        $result['children_policy'] = $this->importChildPolicy($building, $contract);

        foreach ($this->roomsOf($contract, $hotel) as $room) {
            $result['rooms'][] = $this->importRoom($building, $contract, $room, $markup, $result['conflicts']);
        }

        return $result;
    }

    private function findBuilding(string $name): ?Building
    {
        $key = $this->normalise($name);

        return Building::query()->get()->first(fn (Building $building): bool => collect($building->getTranslations('name'))
            ->contains(fn (string $value): bool => $this->normalise($value) === $key));
    }

    private function normalise(string $name): string
    {
        $name = Str::lower(Str::ascii($name));
        $name = preg_replace('/\(.*?\)|\b(resort|hotel|hotels|resorts|sharm|el|sheikh|the|tui|magic|life|&|and)\b/', ' ', $name) ?? $name;

        return trim((string) preg_replace('/[^a-z0-9]+/', ' ', $name));
    }

    /**
     * @param  array<string, mixed>  $contract
     * @param  array<string, mixed>  $hotel
     */
    private function createBuilding(array $contract, array $hotel): Building
    {
        $destination = Destination::query()->where('slug', self::FALLBACK_DESTINATION)->firstOrFail();
        $name = trim((string) preg_replace('/\s*\(.*\)\s*/', ' ', $hotel['name']));
        $slug = Str::slug($name);
        $suffix = 2;

        while (Building::query()->where('slug', $slug)->exists()) {
            $slug = Str::slug($name).'-'.$suffix++;
        }

        return Building::query()->create([
            'name' => ['en' => $name, 'it' => $name],
            'slug' => $slug,
            'type' => BuildingType::Hotel,
            'destination_id' => $destination->id,
            'status' => PublishStatus::Draft,
            'taxes_included' => (bool) ($contract['taxes_included'] ?? true),
            'price_currency' => $contract['currency'] ?? 'EUR',
            'deposit_percent' => 30,
        ]);
    }

    /**
     * Fills empty fields only.
     *
     * @param  array<string, mixed>  $contract
     * @return array<string, string> field => MISSING (added) / MATCHED / CONFLICT
     */
    private function enrichBuilding(Building $building, array $contract): array
    {
        $values = [
            'free_cancellation_hours' => $contract['cancellation']['free_until_hours_before_arrival'] ?? null,
            'release_days' => $this->minReleaseDays($contract),
        ];
        $text = $this->cancellationText($contract);
        $fields = [];
        $updates = [];

        foreach ($values as $field => $value) {
            if ($value === null) {
                continue;
            }

            $current = $building->getAttribute($field);
            $fields[$field] = $current === null ? 'MISSING' : ((int) $current === (int) $value ? 'MATCHED' : 'CONFLICT');

            if ($current === null) {
                $updates[$field] = $value;
            }
        }

        if ($text !== null) {
            $current = $building->getTranslations('cancellation_policy')['en'] ?? null;
            $fields['cancellation_policy'] = blank($current) ? 'MISSING' : ($current === $text ? 'MATCHED' : 'CONFLICT');

            if (blank($current)) {
                $updates['cancellation_policy'] = ['en' => $text];
            }
        }

        if ($updates !== []) {
            $building->update($updates);
        }

        return $fields;
    }

    /**
     * Children policy of the accommodation, only when it has none yet.
     *
     * @param  array<string, mixed>  $contract
     */
    private function importChildPolicy(Building $building, array $contract): ?string
    {
        $policy = $contract['children_policy'] ?? null;

        if ($policy === null) {
            return 'NOT_IN_DOCUMENT';
        }

        if ($building->childPolicy()->exists()) {
            return 'CONFLICT (kept the existing policy)';
        }

        $model = ChildPolicy::query()->create([
            'owner_type' => $building->getMorphClass(),
            'owner_id' => $building->id,
            'children_allowed' => $policy['children_allowed'] ?? true,
            'adult_from_age' => $policy['adult_from_age'] ?? 12,
            'notes' => isset($policy['note']) ? ['en' => $policy['note']] : null,
        ]);

        foreach (array_values(array_filter($policy['rules'] ?? [], fn (array $rule): bool => ! isset($rule['rooms']))) as $index => $rule) {
            $type = match ($rule['rule']) {
                'free' => DiscountType::Free,
                'percent_of_adult' => DiscountType::Percent,
                'fixed_per_night' => DiscountType::FixedPrice,
            };
            $model->bands()->create([
                'child_position' => $rule['child'] ?? null,
                'min_age' => (int) floor($rule['from']),
                'max_age' => (int) floor($rule['to']),
                'discount_type' => $type,
                'discount_value' => $rule['value'] ?? null,
                'sort' => $index,
            ]);
        }

        return 'MISSING (added)';
    }

    /**
     * @param  array<string, mixed>  $contract
     * @param  array{name: string, mode: RoomPricingMode, rates: list<array{0: string, 1: string, 2: float}>}  $room
     * @param  list<string>  $conflicts
     * @return array<string, mixed>
     */
    private function importRoom(Building $building, array $contract, array $room, float $markup, array &$conflicts): array
    {
        $model = $building->rooms()->get()->first(fn (Room $existing): bool => $this->normalise((string) $existing->name) === $this->normalise($room['name']));
        $sell = fn (float $net): float => round($net * (1 + $markup / 100), 2);
        $action = 'MATCHED';

        if ($model === null) {
            $model = $building->rooms()->create([
                'name' => ['en' => $room['name'], 'it' => $room['name']],
                'room_type' => $this->roomType($room['name']),
                'pricing_mode' => $room['mode'],
                'base_price' => $sell(min(array_column($room['rates'], 2))),
                'max_adults' => 2,
                'max_children' => 2,
                'max_total' => 4,
                'units' => 1,
                'min_nights' => (int) ($contract['min_nights'] ?? 1),
                'status' => RoomStatus::Active,
            ]);
            $action = 'MISSING (added, capacity default 2+2: review)';
        }

        $added = 0;

        foreach ($room['rates'] as [$from, $to, $net]) {
            $name = trim(($contract['season'] ?? 'Contract').' '.CarbonImmutable::parse($from)->format('d.m').'-'.CarbonImmutable::parse($to)->format('d.m.Y'));
            $overlap = SeasonPrice::query()->where('priceable_type', $model->getMorphClass())->where('priceable_id', $model->id)
                ->whereNull('nationality_group_id')->whereDate('starts_on', '<=', $to)->whereDate('ends_on', '>=', $from)->first();

            if ($overlap !== null) {
                if ((float) $overlap->price_per_night !== $sell($net)) {
                    $conflicts[] = "{$room['name']} {$from}..{$to}: existing season '{$overlap->name}' {$overlap->price_per_night}, contract {$sell($net)}";
                }

                continue;
            }

            SeasonPrice::query()->create([
                'priceable_type' => $model->getMorphClass(),
                'priceable_id' => $model->id,
                'nationality_group_id' => null,
                'name' => ['en' => $name, 'it' => $name],
                'starts_on' => $from,
                'ends_on' => $to,
                'recurring_yearly' => false,
                'is_active' => true,
                'price_per_night' => $sell($net),
            ]);
            $added++;
        }

        app(SeasonPriceService::class)->refreshFromPrice($model->fresh());

        return ['name' => $room['name'], 'room_id' => $model->id, 'action' => $action, 'seasons_added' => $added];
    }

    /**
     * Room types of a hotel with their double-occupancy net price per period; room supplements per person per night
     * become their own room type (base price + supplement).
     *
     * @param  array<string, mixed>  $contract
     * @param  array<string, mixed>  $hotel
     * @return list<array{name: string, mode: RoomPricingMode, rates: list<array{0: string, 1: string, 2: float}>}>
     */
    private function roomsOf(array $contract, array $hotel): array
    {
        $rooms = [];

        if (isset($hotel['rates'])) {
            $rooms[] = ['name' => $contract['base_room'] ?? 'Standard Room', 'mode' => RoomPricingMode::PerPerson, 'rates' => $hotel['rates']];
        }

        foreach ($hotel['room_types'] ?? [] as $type) {
            $rates = match (true) {
                isset($type['per_person']['dbl']) => $type['per_person']['dbl'],
                isset($type['per_person_rates']) => array_map(fn (array $row): array => [$row[0], $row[1], $row[3]], $type['per_person_rates']),
                isset($type['occupancy_rates']) => array_map(fn (array $row): array => [$row[0], $row[1], $row[3]], $type['occupancy_rates']),
                default => [],
            };

            if ($rates !== []) {
                $rooms[] = ['name' => $type['name'], 'mode' => isset($type['occupancy_rates']) ? RoomPricingMode::PerRoom : RoomPricingMode::PerPerson, 'rates' => $rates];
            }
        }

        if (isset($hotel['rates_by_room'])) {
            foreach ($hotel['room_types_columns'] as $column => $name) {
                $rows = array_filter($hotel['rates_by_room'], fn (array $row): bool => empty($row['unclear']));
                $rooms[] = ['name' => $name, 'mode' => RoomPricingMode::PerPerson, 'rates' => array_values(array_map(fn (array $row): array => [$row['from'], $row['to'], $row['prices'][$column]], $rows))];
            }
        }

        $supplements = $hotel['room_supplements'] ?? $hotel['room_supplements_per_person_night'] ?? $contract['room_supplements_per_person_night'] ?? [];
        $base = $rooms[0] ?? null;

        foreach ($base !== null && $base['mode'] === RoomPricingMode::PerPerson ? $supplements : [] as $name => $supplement) {
            $rooms[] = [
                'name' => $name,
                'mode' => RoomPricingMode::PerPerson,
                'rates' => array_map(fn (array $row): array => [$row[0], $row[1], $row[2] + $supplement], $base['rates']),
            ];
        }

        return array_map(fn (array $room): array => [...$room, 'rates' => array_values(array_filter($room['rates'], fn (array $row): bool => $row[2] !== null))], $rooms);
    }

    private function roomType(string $name): RoomType
    {
        $name = Str::lower($name);

        return match (true) {
            str_contains($name, 'suite') => RoomType::Suite,
            str_contains($name, 'family') => RoomType::Family,
            str_contains($name, 'single') => RoomType::Single,
            default => RoomType::Double,
        };
    }

    /**
     * @param  array<string, mixed>  $contract
     */
    private function minReleaseDays(array $contract): ?int
    {
        $days = array_values($contract['release_days_by_period'] ?? []);

        if (isset($contract['release_days'])) {
            $days[] = $contract['release_days'];
        }

        return $days === [] ? null : (int) min($days);
    }

    /**
     * @param  array<string, mixed>  $contract
     */
    private function cancellationText(array $contract): ?string
    {
        $text = $contract['cancellation']['text'] ?? [];

        return $text === [] ? null : implode("\n", $text);
    }

    /**
     * @param  array<string, mixed>  $contract
     */
    private function hasOccupancyRates(array $contract): bool
    {
        $json = json_encode($contract['hotels']);

        return str_contains((string) $json, '"sgl"') || str_contains((string) $json, 'per_person_columns') || str_contains((string) $json, 'occupancy_columns') || isset($contract['single_supplement_percent']);
    }

    /**
     * @param  array<string, mixed>  $contract
     */
    private function hasGalaDinners(array $contract): bool
    {
        return isset($contract['gala_dinners']) || str_contains((string) json_encode($contract['hotels']), 'gala_dinners');
    }
}
