<?php

namespace App\Services;

use App\DTOs\Room\RoomData;
use App\DTOs\Room\RoomFilterData;
use App\Enums\ActivityAction;
use App\Enums\RoomAvailabilityStatus;
use App\Enums\RoomUnavailableReason;
use App\Exceptions\DomainValidationException;
use App\Models\Booking;
use App\Models\MealPlan;
use App\Models\Room;
use App\Models\RoomAvailability;
use App\Repositories\Contracts\MealPlanRepositoryInterface;
use App\Repositories\Contracts\RoomRepositoryInterface;
use App\Services\Pricing\RoomPricingEngine;
use Carbon\CarbonImmutable;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Collection as SupportCollection;

class RoomService
{
    public function __construct(
        private readonly RoomRepositoryInterface $rooms,
        private readonly SeasonPriceService $seasons,
        private readonly CurrencyService $currencies,
        private readonly ActivityLogger $activity,
        private readonly RoomPricingEngine $engine,
        private readonly NationalityService $nationalities,
        private readonly MealPlanRepositoryInterface $mealPlans,
    ) {}

    public function paginate(RoomFilterData $filters): LengthAwarePaginator
    {
        $filters = $filters->withPriceBounds(
            $filters->priceMin !== null ? $this->currencies->toEur($filters->priceMin) : null,
            $filters->priceMax !== null ? $this->currencies->toEur($filters->priceMax) : null,
        );

        $page = $this->rooms->paginateBookable($filters);

        if ($filters->checksAvailability()) {
            foreach ($page->items() as $room) {
                $room->setAttribute('unavailable_reasons', array_map(
                    fn (RoomUnavailableReason $reason): string => $reason->value,
                    $room->unavailableReasons($filters->nights(), $filters->guests),
                ));
            }
        }

        if ($filters->nights() !== null) {
            $groupId = $this->nationalities->currentGroup()->id;

            foreach ($page->items() as $room) {
                $room->setAttribute('stay_price', $this->engine->estimateStay($room, $filters->checkIn, $filters->checkOut, $filters->guests ?? 1, $groupId));
            }
        }

        return $page;
    }

    public function findBookable(int $id): ?Room
    {
        return $this->rooms->findBookable($id);
    }

    /**
     * @param  list<int>  $ids
     * @return Collection<int, Room>
     */
    public function findBookableMany(array $ids): Collection
    {
        return $this->rooms->findBookableMany($ids);
    }

    /**
     * @return Collection<int, Room>
     */
    public function siblings(Room $room, int $limit = 6): Collection
    {
        return $this->rooms->siblings($room, $limit);
    }

    /**
     * @return Collection<int, Room>
     */
    public function featured(int $limit = 6): Collection
    {
        return $this->rooms->featured($limit);
    }

    public function create(RoomData $data): Room
    {
        $room = $this->rooms->create($data->toAttributes());
        $this->seasons->refreshFromPrice($room);

        return $room;
    }

    public function update(Room $room, RoomData $data): Room
    {
        $room = $this->rooms->update($room, $data->toAttributes());
        $this->seasons->refreshFromPrice($room);

        return $room;
    }

    /**
     * Replace the meal plans a room offers.
     *
     * @param  array<int, array{adult_price: float, child_price: float, is_default: bool}>  $plans  keyed by meal plan id
     */
    public function syncMealPlans(Room $room, array $plans): void
    {
        $this->rooms->syncMealPlans($room, $plans);
    }

    /**
     * Room editor rows: every active catalogue plan with the room's offer (or not offered).
     *
     * @return list<array{plan: MealPlan, offered: bool, adult_price: float|null, child_price: float|null, is_default: bool}>
     */
    public function mealPlanEditorRows(Room $room): array
    {
        $offers = $room->exists ? $this->rooms->mealPlanOffers($room)->keyBy('meal_plan_id') : collect();

        return $this->mealPlans->active()->map(fn (MealPlan $plan): array => [
            'plan' => $plan,
            'offered' => $offers->has($plan->id),
            'adult_price' => $offers->has($plan->id) ? (float) $offers[$plan->id]->adult_price : null,
            'child_price' => $offers->has($plan->id) ? (float) $offers[$plan->id]->child_price : null,
            'is_default' => (bool) ($offers[$plan->id]->is_default ?? false),
        ])->values()->all();
    }

    public function delete(Room $room): void
    {
        $this->rooms->delete($room);
    }

    /**
     * @return Builder<Room>
     */
    public function adminQuery(?int $buildingId = null): Builder
    {
        return $this->rooms->adminQuery($buildingId);
    }

    /**
     * Month grid for the availability calendar: weeks (Mon-Sun) of days with their status.
     *
     * @return list<list<array{date: string, day: int, in_month: bool, past: bool, status: RoomAvailabilityStatus, taken: int, units: int, references: list<string>}>>
     */
    public function calendar(Room $room, CarbonImmutable $month): array
    {
        $first = $month->startOfMonth();
        $start = $first->startOfWeek(CarbonImmutable::MONDAY);
        $end = $first->endOfMonth()->endOfWeek(CarbonImmutable::SUNDAY);
        $rows = $this->rooms->availabilityForRooms([$room->id], $start, $end)->groupBy(fn (RoomAvailability $day): string => $day->date->toDateString());
        $today = now()->toDateString();
        $weeks = [];

        for ($day = $start; $day->lte($end); $day = $day->addDay()) {
            $night = $this->night($rows->get($day->toDateString(), collect()), $room->units);

            $weeks[intdiv((int) $start->diffInDays($day), 7)][] = [
                'date' => $day->toDateString(),
                'day' => $day->day,
                'in_month' => $day->month === $first->month,
                'past' => $day->toDateString() < $today,
                'status' => match ($night['status']) {
                    'blocked' => RoomAvailabilityStatus::Closed,
                    'booked' => RoomAvailabilityStatus::Booked,
                    'held' => RoomAvailabilityStatus::Held,
                    default => RoomAvailabilityStatus::Open,
                },
                'taken' => $night['taken'],
                'units' => $room->units,
                'references' => array_column($night['bookings'], 'reference'),
            ];
        }

        return array_values($weeks);
    }

    /**
     * One night of a room over all its units: "partial" while some units are still free.
     *
     * @param  SupportCollection<int, RoomAvailability>  $rows  availability rows of that night, one per unit
     * @return array{status: string, taken: int, imported: bool, bookings: list<array{id: int, reference: string, lead_name: string, check_in: string|null}>, held: list<RoomAvailability>}
     */
    private function night(SupportCollection $rows, int $units): array
    {
        $blocking = $rows->filter(fn (RoomAvailability $row): bool => $row->blocksBooking());
        $closed = $blocking->contains('status', RoomAvailabilityStatus::Closed);
        $taken = $closed ? $units : $blocking->count();

        return [
            'status' => match (true) {
                $closed => 'blocked',
                $taken === 0 => 'free',
                $taken < $units => 'partial',
                $blocking->contains('status', RoomAvailabilityStatus::Booked) => 'booked',
                default => 'held',
            },
            'taken' => $taken,
            'imported' => $rows->whereNotNull('room_ical_feed_id')->isNotEmpty(),
            'bookings' => $blocking->pluck('booking')->filter()->unique('id')
                ->map(fn (Booking $booking): array => ['id' => $booking->id, 'reference' => $booking->reference, 'lead_name' => $booking->lead_name, 'check_in' => $booking->check_in?->toDateString()])->values()->all(),
            'held' => $blocking->filter(fn (RoomAvailability $row): bool => $row->status === RoomAvailabilityStatus::Held && $row->booking !== null)->values()->all(),
        ];
    }

    /**
     * Occupancy grid of every room for one month (A1): rows grouped by building, one cell per night with
     * free / held / booked / blocked and the booking reference. Two queries, whatever the number of rooms.
     *
     * @return array{days: list<array{date: string, day: int, weekday: string, weekend: bool, today: bool, past: bool}>, buildings: list<array{id: int, name: string, rooms: list<array<string, mixed>>}>, totals: array<string, int>, holds: list<array<string, mixed>>}
     */
    public function occupancy(CarbonImmutable $month, ?int $buildingId = null): array
    {
        $first = $month->startOfMonth();
        $last = $first->endOfMonth()->startOfDay();
        $today = now()->toDateString();
        $rooms = $this->rooms->forOccupancy($buildingId);
        $rows = $this->rooms->availabilityForRooms($rooms->pluck('id')->all(), $first, $last)
            ->groupBy('room_id')
            ->map(fn ($days) => $days->groupBy(fn (RoomAvailability $day): string => $day->date->toDateString()));

        $days = [];

        for ($day = $first; $day->lte($last); $day = $day->addDay()) {
            $days[] = [
                'date' => $day->toDateString(),
                'day' => $day->day,
                'weekday' => $day->format('D'),
                'weekend' => $day->isWeekend(),
                'today' => $day->toDateString() === $today,
                'past' => $day->toDateString() < $today,
            ];
        }

        $totals = ['free' => 0, 'partial' => 0, 'held' => 0, 'booked' => 0, 'blocked' => 0];
        $buildings = [];
        $holds = [];

        foreach ($rooms as $room) {
            $cells = [];

            foreach ($days as $day) {
                $night = $this->night($rows->get($room->id)?->get($day['date']) ?? collect(), $room->units);
                $totals[$night['status']]++;
                $cells[] = ['date' => $day['date'], 'booking' => $night['bookings'][0] ?? null, ...$night];

                foreach ($night['held'] as $row) {
                    $holds[$row->booking_id] ??= ['id' => $row->booking_id, 'reference' => $row->booking->reference, 'lead_name' => $row->booking->lead_name, 'held_until' => $row->held_until, 'rooms' => []];
                    $holds[$row->booking_id]['rooms'][$room->id] = (string) $room->name;
                }
            }

            $buildings[$room->building_id] ??= ['id' => $room->building_id, 'name' => (string) $room->building?->name, 'rooms' => []];
            $buildings[$room->building_id]['rooms'][] = [
                'id' => $room->id,
                'name' => (string) $room->name,
                'number' => $room->unitNumber(),
                'units' => $room->units,
                'inactive' => $room->status?->value === 'inactive',
                'cells' => $cells,
            ];
        }

        return ['days' => $days, 'buildings' => array_values($buildings), 'totals' => $totals, 'holds' => array_values($holds)];
    }

    public function findOrFail(int $id): Room
    {
        return $this->rooms->findOrFail($id);
    }

    /**
     * Manual blocks (maintenance, owner use). Only "open" and "closed" can be set by hand.
     *
     * @param  list<string>  $dates
     *
     * @throws DomainValidationException
     */
    public function setAvailability(Room $room, array $dates, RoomAvailabilityStatus $status): int
    {
        if (! in_array($status, [RoomAvailabilityStatus::Open, RoomAvailabilityStatus::Closed], true)) {
            throw DomainValidationException::withErrors(['status' => ['Only open and closed can be set manually.']]);
        }

        $changed = $this->rooms->setManualStatus($room, $dates, $status);

        if ($changed > 0) {
            $nights = collect($dates)->sort()->values();
            $range = $nights->first() === $nights->last() ? $nights->first() : $nights->first().' – '.$nights->last();
            $this->activity->log(
                ActivityAction::Updated,
                $room,
                'Room “'.$room->name.'”: '.$changed.' '.str('night')->plural($changed).' '.($status === RoomAvailabilityStatus::Closed ? 'blocked' : 'unblocked').' ('.$range.')',
                ['status' => $status->value, 'dates' => $nights->all(), 'changed' => $changed],
            );
        }

        return $changed;
    }
}
