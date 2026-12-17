<?php

namespace App\Services;

use App\DTOs\Pricing\QuoteLineData;
use App\DTOs\Pricing\QuoteResultData;
use App\Enums\BookingStatus;
use App\Enums\RoomAvailabilityStatus;
use App\Enums\TravelerType;
use App\Models\Booking;
use App\Models\BookingRoom;
use App\Models\BookingTraveler;
use App\Models\Room;
use App\Models\RoomAvailability;
use Carbon\CarbonInterface;
use Illuminate\Support\Collection;

/**
 * Writes the rooms of a booking from its quote (SRS 6.4, 7.1, 7.2): accommodation rooms with their guests, extra
 * beds and cots, Nile cabins and trip/package hotel rooms per stage, and the nights held or booked in the calendars.
 * Runs inside the caller's booking transaction.
 */
class BookingRoomWriter
{
    /**
     * Accommodation rooms of the quote (context "rooms"), each with its allocated travellers.
     *
     * @param  Collection<int, Room>  $rooms  keyed by id
     * @param  list<BookingTraveler>  $travelers
     */
    public function storeStayRooms(Booking $booking, Collection $rooms, QuoteResultData $quote, array $travelers): void
    {
        $summaries = $quote->context['rooms'] ?? [];
        $allocations = $this->allocateTravelers($travelers, array_map(fn (array $room): array => ['adults' => $room['adults'], 'child_ages' => $room['children_ages']], $summaries));

        foreach ($summaries as $position => $summary) {
            /** @var Room $room */
            $room = $rooms->get($summary['room_id']);
            $roomLines = array_filter($quote->lines, fn (QuoteLineData $line): bool => ($line->meta['room_index'] ?? null) === $summary['index']);
            $partnerTotal = $quote->isPartnerQuote() ? round(array_sum(array_map(fn (QuoteLineData $line): float => (float) $line->partnerTotal, $roomLines)), 2) : null;

            $bookingRoom = $booking->rooms()->create([
                'room_id' => $room->id,
                'room_name' => (string) $room->name,
                'room_number' => $room->unitNumber(),
                'pricing_method' => $room->pricing_mode->value,
                'adults' => $summary['adults'],
                'child_ages' => $summary['children_ages'],
                'extra_beds' => $summary['extra_beds'],
                'cots' => $summary['cots'],
                'meal_plan_id' => $summary['meal_plan']['id'] ?? null,
                'meal_plan_name' => $summary['meal_plan']['name'] ?? null,
                'nights' => $summary['nights'],
                'price' => $summary['nights'] > 0 ? round($summary['room_total'] / $summary['nights'], 2) : 0,
                'total' => $summary['total'],
                'extras_total' => $summary['extras_total'],
                'partner_total' => $partnerTotal,
            ]);

            $this->attachGuests($bookingRoom, $allocations[$position] ?? [], $summary['guests'] ?? []);
        }
    }

    /**
     * Cabins or hotel rooms of a trip, or hotel rooms of package stages (quote lines of type "room"); travellers are
     * allocated per stage. Hotel rooms keep the accommodation room (room_id) for its calendar.
     *
     * @param  list<BookingTraveler>  $travelers
     */
    public function storeRoomOptions(Booking $booking, QuoteResultData $quote, array $travelers): void
    {
        $byStage = [];

        foreach ($quote->linesOfType(QuoteLineData::TYPE_ROOM) as $line) {
            $byStage[(int) ($line->meta['stage_position'] ?? 0)][] = $line;
        }

        foreach ($byStage as $lines) {
            $allocations = $this->allocateTravelers($travelers, array_map(fn (QuoteLineData $line): array => ['adults' => $line->meta['adults'], 'child_ages' => $line->meta['children_ages']], $lines));

            foreach ($lines as $position => $line) {
                $bookingRoom = $booking->rooms()->create([
                    'room_id' => $line->meta['room_id'] ?? null,
                    'room_option_id' => $line->meta['room_option_id'] ?? null,
                    'stage_position' => $line->meta['stage_position'],
                    'room_name' => $line->meta['room_name'] ?? $line->label,
                    'room_number' => $line->meta['room_number'] ?? null,
                    'pricing_method' => $line->meta['pricing_mode'],
                    'adults' => $line->meta['adults'],
                    'child_ages' => $line->meta['children_ages'],
                    'extra_beds' => $line->meta['extra_beds'] ?? 0,
                    'cots' => $line->meta['cots'] ?? 0,
                    'meal_plan_id' => $line->meta['meal_plan']['id'] ?? null,
                    'meal_plan_name' => $line->meta['meal_plan']['name'] ?? null,
                    'nights' => $line->meta['nights'],
                    'price' => isset($line->meta['room_id']) ? $line->meta['price'] : $line->unitPrice,
                    'total' => $line->total,
                    'extras_total' => $line->meta['extras_total'] ?? 0,
                    'partner_total' => $line->partnerTotal,
                ]);

                $this->attachGuests($bookingRoom, $allocations[$position] ?? [], isset($line->meta['room_id']) ? $line->meta['guests'] : []);
            }
        }
    }

    /**
     * Blocks the quoted nights of every room for the booking: held until the payment deadline, or booked. Each
     * booked unit of a night takes the lowest unit slot not taken by a booking or a closure (slot 1 keeps its price
     * override); the quote has already checked that enough units are free.
     */
    public function blockNights(Booking $booking, QuoteResultData $quote, RoomAvailabilityStatus $status, ?CarbonInterface $holdUntil = null): void
    {
        foreach ($this->roomNights($quote) as [$roomId, $date]) {
            $taken = RoomAvailability::query()->where('room_id', $roomId)->where('date', $date)->lockForUpdate()->get()
                ->filter(fn (RoomAvailability $day): bool => $day->blocksBooking())->pluck('unit')->all();
            $unit = 1;

            while (in_array($unit, $taken, true)) {
                $unit++;
            }

            RoomAvailability::query()->updateOrCreate(
                ['room_id' => $roomId, 'date' => $date, 'unit' => $unit],
                [
                    'status' => $status,
                    'booking_id' => $booking->id,
                    'room_ical_feed_id' => null,
                    'held_until' => $status === RoomAvailabilityStatus::Held ? $holdUntil : null,
                ],
            );
        }
    }

    /**
     * Every accommodation room night of a quote, one entry per unit: stay nights, and the nights of the hotel
     * rooms of trips and package stages.
     *
     * @return list<array{0: int, 1: string}>
     */
    private function roomNights(QuoteResultData $quote): array
    {
        $nights = array_map(fn (QuoteLineData $line): array => [(int) $line->meta['room_id'], (string) $line->meta['date']], $quote->linesOfType(QuoteLineData::TYPE_NIGHT));

        foreach ($quote->linesOfType(QuoteLineData::TYPE_ROOM) as $line) {
            foreach (isset($line->meta['room_id']) ? $line->meta['dates'] ?? [] : [] as $date) {
                $nights[] = [(int) $line->meta['room_id'], (string) $date];
            }
        }

        return $nights;
    }

    /**
     * Frees every night the booking holds or books (price overrides on those dates are kept).
     */
    public function releaseNights(Booking $booking): void
    {
        RoomAvailability::query()->where('booking_id', $booking->id)->whereNotNull('price_override')
            ->update(['status' => RoomAvailabilityStatus::Open, 'booking_id' => null, 'held_until' => null]);
        RoomAvailability::query()->where('booking_id', $booking->id)->delete();
    }

    /**
     * Calendar status of a booking's nights: booked once paid or confirmed, otherwise held.
     */
    public function statusFor(Booking $booking): RoomAvailabilityStatus
    {
        return in_array($booking->status, [BookingStatus::AwaitingPayment, BookingStatus::AwaitingReceiptReview], true)
            ? RoomAvailabilityStatus::Held
            : RoomAvailabilityStatus::Booked;
    }

    /**
     * End of the hold of an unpaid booking's nights: the payment deadline, or no end while a proof of payment
     * awaits the admin's review (the rooms must not be released under a payment that may be approved, SRS 6.5).
     */
    public function holdUntil(Booking $booking): ?CarbonInterface
    {
        if ($booking->status === BookingStatus::AwaitingReceiptReview) {
            return null;
        }

        return $booking->payment_due_at ?? now()->addMinutes(BookingService::DEFAULT_HOLD_MINUTES);
    }

    /**
     * Keeps the calendar in step with the booking status: paid or confirmed bookings own their nights (booked, no
     * expiry); unpaid ones hold them until the payment deadline (or while a proof is under review).
     */
    public function syncNightsWithStatus(Booking $booking): void
    {
        $status = $this->statusFor($booking);

        RoomAvailability::query()
            ->where('booking_id', $booking->id)
            ->whereIn('status', [RoomAvailabilityStatus::Held, RoomAvailabilityStatus::Booked])
            ->update([
                'status' => $status,
                'held_until' => $status === RoomAvailabilityStatus::Held ? $this->holdUntil($booking) : null,
            ]);
    }

    /**
     * Splits travellers into rooms: adults in order, children matched by age when possible. Travellers left over
     * (types not matching the allocation) go to the last room so nobody is lost.
     *
     * @param  list<BookingTraveler>  $travelers
     * @param  list<array{adults: int, child_ages: list<int>}>  $rooms
     * @return list<list<BookingTraveler>>
     */
    public function allocateTravelers(array $travelers, array $rooms): array
    {
        $adults = array_values(array_filter($travelers, fn (BookingTraveler $traveler): bool => $traveler->type === TravelerType::Adult));
        $children = array_values(array_filter($travelers, fn (BookingTraveler $traveler): bool => $traveler->type !== TravelerType::Adult));
        $result = [];

        foreach ($rooms as $position => $room) {
            $result[$position] = array_splice($adults, 0, $room['adults']);

            foreach ($room['child_ages'] as $age) {
                $match = null;

                foreach ($children as $index => $child) {
                    if ($child->age === $age) {
                        $match = $index;

                        break;
                    }
                }

                $match ??= array_key_first($children);

                if ($match !== null) {
                    $result[$position][] = $children[$match];
                    unset($children[$match]);
                }
            }
        }

        if ($result !== []) {
            $last = array_key_last($result);
            $result[$last] = [...$result[$last], ...$adults, ...array_values($children)];
        }

        return $result;
    }

    /**
     * @param  list<BookingTraveler>  $travelers
     * @param  list<array{type: string, age: int|null, total: float, discount: float}>  $prices  per-person breakdown
     */
    private function attachGuests(BookingRoom $room, array $travelers, array $prices): void
    {
        $adultPrices = array_values(array_filter($prices, fn (array $guest): bool => $guest['type'] === 'adult'));
        $childPrices = array_values(array_filter($prices, fn (array $guest): bool => $guest['type'] === 'child'));

        foreach ($travelers as $traveler) {
            $price = $traveler->type === TravelerType::Adult ? array_shift($adultPrices) : array_shift($childPrices);

            $room->guests()->create([
                'booking_traveler_id' => $traveler->id,
                'guest_price' => $price['total'] ?? null,
                'discount_applied' => $price !== null && $price['discount'] > 0 ? $price['discount'] : null,
            ]);
        }
    }
}
