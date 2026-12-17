<?php

namespace App\Services;

use App\DTOs\Building\BuildingFilterData;
use App\DTOs\Building\BuildingListingItemData;
use App\Enums\BookingStatus;
use App\Enums\TripType;
use App\Models\Booking;
use App\Models\BookingRoom;
use App\Models\Building;
use App\Models\Destination;
use App\Models\Package;
use App\Models\PackageStage;
use App\Models\Room;
use App\Models\TransferHub;
use App\Models\Trip;
use App\Repositories\Contracts\BookingRepositoryInterface;
use App\Repositories\Contracts\DestinationRepositoryInterface;
use App\Repositories\Contracts\TransferHubRepositoryInterface;
use App\Repositories\Contracts\TripRepositoryInterface;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

/**
 * "Complete your trip": what to book next after a booking, from where and when the customer will be
 * (rules: side-session notes booking-recommendations-plan.md). Each section is
 * ['kind' => transfer|stays|trips, 'destination' => Destination, ...prefill, 'items' => ...], ranked.
 */
class BookingRecommendationService
{
    private const LIMIT = 3;

    private const NON_NILE = [TripType::SingleDay, TripType::MultiDay];

    public function __construct(
        private readonly TripRepositoryInterface $trips,
        private readonly TransferHubRepositoryInterface $hubs,
        private readonly DestinationRepositoryInterface $destinations,
        private readonly BookingRepositoryInterface $bookings,
        private readonly BuildingListingService $listing,
    ) {}

    /**
     * @return list<array<string, mixed>>
     */
    public function forBooking(Booking $booking): array
    {
        $today = CarbonImmutable::today();
        $from = $booking->start_date ?? $booking->check_in;
        $to = $booking->end_date ?? $booking->check_out ?? $from;
        // Partner bookings are resold by the partner; voided or finished bookings have nothing to complete.
        if ($booking->partner_id !== null || $from === null || $to->lt($today)
            || in_array($booking->status, [...BookingStatus::voided(), BookingStatus::Completed], true)) {
            return [];
        }

        $anchor = $this->anchor($booking);
        if ($anchor === null || $anchor['destinations'] === []) {
            return [];
        }
        $this->excludeOtherBookings($booking, $from, $to, $anchor);

        $party = ['adults' => (int) $booking->adults, 'children' => (int) $booking->children];
        $first = $anchor['destinations'][0];
        $last = end($anchor['destinations']);
        $all = $anchor['destinations'];

        $sections = match ($anchor['kind']) {
            'stay' => [
                $this->transfer($first, $anchor, $from, $to, $party),
                $this->tripsAt($all, $anchor, $to->gt($from->addDay()) ? $from->addDay() : $from, $party, TripType::cases()),
            ],
            'cruise' => [
                $this->stays($last, $anchor, $to, $to->addDays(2), $party),
                $first->is($last) ? null : $this->stays($first, $anchor, $from->subDay(), $from, $party),
                $this->transfer($first, $anchor, $from, null, $party),
                $this->tripsAt($all, $anchor, $to->addDay(), $party, self::NON_NILE),
            ],
            'package' => [
                $this->tripsAt($all, $anchor, $from->addDay(), $party, self::NON_NILE),
                $this->stays($last, $anchor, $to, $to->addDays(2), $party),
                $this->transfer($first, $anchor, $from, null, $party),
            ],
            'transfer' => [
                $this->stays($first, $anchor, $from, $to->gt($from) ? $to : $from->addDays(3), $party),
                $this->tripsAt($all, $anchor, $from->addDay(), $party, self::NON_NILE),
            ],
            default => [ // trip
                $this->stays($first, $anchor, $from, $to->gt($from) ? $to : $from->addDay(), $party),
                $this->transfer($first, $anchor, $from, null, $party),
                $this->tripsAt($all, $anchor, $to->addDay(), $party, TripType::cases()),
            ],
        };

        return array_values(array_filter($sections));
    }

    /**
     * Where and when: destinations in travel order, the stay point a transfer drops off at, and what is already booked.
     *
     * @return array{kind: string, destinations: list<Destination>, point: array{name: string, lat: float, lng: float}|null, trip_ids: list<int>, building_ids: list<int>, stay_destination_ids: list<int>, has_transfer: bool}|null
     */
    private function anchor(Booking $booking): ?array
    {
        $bookable = $booking->bookable;
        $anchor = ['kind' => 'trip', 'destinations' => [], 'point' => null, 'trip_ids' => [], 'building_ids' => [], 'stay_destination_ids' => [], 'has_transfer' => false];

        if ($bookable instanceof Room) {
            $booking->loadMissing('rooms.room.building.destination');
            $building = $bookable->building;
            $anchor['kind'] = 'stay';
            $anchor['destinations'] = array_filter([$building?->destination]);
            $anchor['building_ids'] = $booking->rooms->toBase()->map(fn (BookingRoom $room): ?int => $room->room?->building_id)->push($building?->id)->filter()->unique()->values()->all();
            $anchor['point'] = $building?->lat !== null ? ['name' => $building->name, 'lat' => (float) $building->lat, 'lng' => (float) $building->lng] : null;
        } elseif ($bookable instanceof Trip) {
            $bookable->loadMissing('destination');
            $this->excludeHotels($booking, $anchor);
            $cruise = $bookable->type === TripType::Nile && (int) $bookable->nights > 0;
            $anchor['kind'] = $cruise ? 'cruise' : 'trip';
            $anchor['destinations'] = array_values(array_unique(array_filter([
                $bookable->destination,
                $cruise ? $this->destinationNamed($bookable->itinerary_to) : null,
            ]), SORT_REGULAR));
            $anchor['trip_ids'] = [$bookable->id];
            if ($bookable->type !== TripType::SingleDay && $bookable->lat !== null && $bookable->lng !== null) {
                $anchor['point'] = ['name' => (string) ($bookable->meeting_point ?: $bookable->title), 'lat' => (float) $bookable->lat, 'lng' => (float) $bookable->lng];
            }
        } elseif ($bookable instanceof Package) {
            $bookable->loadMissing(['stages.destination', 'stages.stageTrips']);
            $anchor['kind'] = 'package';
            // Nights after the package are suggested in another hotel than the ones already booked.
            $anchor['building_ids'] = $this->hotels($booking)->pluck('id')->all();
            $anchor['destinations'] = $bookable->stages->map(fn (PackageStage $stage): ?Destination => $stage->destination)->filter()->unique('id')->values()->all();
            $anchor['trip_ids'] = $bookable->stages->toBase()->flatMap(fn (PackageStage $stage) => $stage->stageTrips->pluck('trip_id'))->unique()->values()->all();
            $anchor['has_transfer'] = $bookable->includedTransfers()->exists() || $booking->includedTransfers()->exists();
        } elseif ($bookable instanceof TransferHub) {
            $bookable->loadMissing('destination');
            $request = $booking->transferRequest;
            $anchor['kind'] = 'transfer';
            $anchor['destinations'] = array_filter([$bookable->destination]);
            $anchor['has_transfer'] = true;
            $anchor['point'] = $request?->destination_lat !== null ? ['name' => (string) $request->destination_name, 'lat' => $request->destination_lat, 'lng' => (float) $request->destination_lng] : null;
        } else {
            return null;
        }

        $anchor['destinations'] = array_values($anchor['destinations']);

        return $anchor;
    }

    /**
     * The customer's other live bookings over the same days: no second transfer, no hotel where they already sleep,
     * no trip they already have.
     *
     * @param  array<string, mixed>  $anchor
     */
    private function excludeOtherBookings(Booking $booking, CarbonImmutable $from, CarbonImmutable $to, array &$anchor): void
    {
        foreach ($this->bookings->customerBookingsBetween($booking, $from, $to) as $other) {
            $bookable = $other->bookable;
            if ($bookable instanceof Trip) {
                $anchor['trip_ids'][] = $bookable->id;
                $this->excludeHotels($other, $anchor);
            } elseif ($bookable instanceof Room) {
                $bookable->loadMissing('building');
                $anchor['building_ids'] = [...$anchor['building_ids'], ...$other->rooms->toBase()->map(fn (BookingRoom $room): ?int => $room->room?->building_id)->filter()->all(), $bookable->building_id];
                $anchor['stay_destination_ids'][] = $bookable->building?->destination_id;
            } elseif ($bookable instanceof TransferHub) {
                $anchor['has_transfer'] = true;
            }
        }
    }

    /**
     * Hotels of the accommodation rooms in a booking.
     *
     * @return Collection<int, Building>
     */
    private function hotels(Booking $booking): Collection
    {
        return $booking->loadMissing('rooms.room.building')->rooms->toBase()->map(fn (BookingRoom $room): ?Building => $room->room?->building)->filter()->unique('id')->values();
    }

    /**
     * The customer already sleeps in the hotels added to a trip: no other hotel there.
     *
     * @param  array<string, mixed>  $anchor
     */
    private function excludeHotels(Booking $booking, array &$anchor): void
    {
        foreach ($this->hotels($booking) as $hotel) {
            $anchor['building_ids'][] = $hotel->id;
            $anchor['stay_destination_ids'][] = $hotel->destination_id;
        }
    }

    /**
     * Airport transfer at the destination, prefilled with the stay point, dates and party.
     *
     * @param  array<string, mixed>  $anchor
     * @param  array{adults: int, children: int}  $party
     * @return array<string, mixed>|null
     */
    private function transfer(Destination $destination, array $anchor, CarbonImmutable $date, ?CarbonImmutable $return, array $party): ?array
    {
        if ($anchor['has_transfer'] || $date->lt(CarbonImmutable::today())) {
            return null;
        }
        $hub = $this->hubs->enabled()
            ->where('destination_id', $destination->id)
            ->sortBy(fn (TransferHub $hub): int => $hub->type->value === 'airport' ? 0 : 1)
            ->first();

        return $hub === null ? null : [
            'kind' => 'transfer',
            'destination' => $destination,
            'transfer' => [
                'hub_id' => $hub->id,
                'hub_name' => $hub->name,
                'to' => $anchor['point'],
                'date' => $date->toDateString(),
                'return_date' => $return?->gt($date) ? $return->toDateString() : null,
                'passengers' => max(1, $party['adults'] + $party['children']),
            ],
        ];
    }

    /**
     * Properties with free rooms for the nights, as on the Accommodation search.
     *
     * @param  array<string, mixed>  $anchor
     * @param  array{adults: int, children: int}  $party
     * @return array<string, mixed>|null
     */
    private function stays(Destination $destination, array $anchor, CarbonImmutable $checkIn, CarbonImmutable $checkOut, array $party): ?array
    {
        $checkIn = $checkIn->max(CarbonImmutable::today());
        if ($checkOut->lte($checkIn) || in_array($destination->id, $anchor['stay_destination_ids'], true)) {
            return null;
        }
        $exclude = array_unique($anchor['building_ids']);
        $items = collect($this->listing->paginate(BuildingFilterData::fromArray([
            'destination' => $destination->slug,
            'check_in' => $checkIn->toDateString(),
            'check_out' => $checkOut->toDateString(),
            'only_available' => true,
            'per_page' => self::LIMIT + count($exclude),
        ]))->items())
            ->reject(fn (BuildingListingItemData $item): bool => in_array($item->building->id, $exclude, true))
            ->take(self::LIMIT)
            ->values();

        return $items->isEmpty() ? null : [
            'kind' => 'stays',
            'destination' => $destination,
            'prefill' => ['check_in' => $checkIn->toDateString(), 'check_out' => $checkOut->toDateString(), ...$party],
            'items' => $items,
        ];
    }

    /**
     * @param  list<Destination>  $destinations
     * @param  array<string, mixed>  $anchor
     * @param  array{adults: int, children: int}  $party
     * @param  list<TripType>  $types
     * @return array<string, mixed>|null
     */
    private function tripsAt(array $destinations, array $anchor, CarbonImmutable $date, array $party, array $types): ?array
    {
        $trips = $this->trips->recommendable(array_map(fn (Destination $d): int => $d->id, $destinations), array_values(array_unique($anchor['trip_ids'])), $types, self::LIMIT);

        return $trips->isEmpty() ? null : [
            'kind' => 'trips',
            'destination' => $trips->first()->destination,
            'prefill' => ['date' => $date->max(CarbonImmutable::tomorrow())->toDateString(), ...$party],
            'items' => $trips,
        ];
    }

    /**
     * Destination whose name (any language) is the Nile itinerary end ("Aswan").
     */
    private function destinationNamed(?string $place): ?Destination
    {
        $place = mb_strtolower(trim((string) $place));

        return $place === '' ? null : $this->destinations->active()->first(fn (Destination $destination): bool => (new Collection($destination->getTranslations('name')))
            ->contains(fn ($name): bool => is_string($name) && $name !== '' && str_contains($place, mb_strtolower($name))));
    }
}
