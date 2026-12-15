<?php

namespace App\Services;

use App\Enums\BookingStatus;
use App\Models\Booking;
use App\Models\Review;
use App\Services\Notifications\NotificationContextFactory;
use BaconQrCode\Renderer\GDLibRenderer;
use BaconQrCode\Writer;
use Carbon\CarbonImmutable;

/**
 * Review page of a booking, opened by its customers from a QR code the partner shows them. The code in the link only
 * opens this page: it never gives access to the booking itself (unlike the booking's access token).
 */
class ReviewInviteService
{
    /**
     * @var list<BookingStatus>
     */
    private const REVIEWABLE = [BookingStatus::Confirmed, BookingStatus::FullyPaid, BookingStatus::Completed];

    public function __construct(
        private readonly NotificationContextFactory $context,
    ) {}

    public function code(Booking $booking): string
    {
        return substr(hash_hmac('sha256', 'review-invite|'.$booking->reference, (string) config('app.key')), 0, 24);
    }

    public function matches(Booking $booking, string $code): bool
    {
        return hash_equals($this->code($booking), $code);
    }

    public function url(Booking $booking): string
    {
        return $this->context->frontend("{$booking->locale}/review/{$booking->reference}", ['code' => $this->code($booking)]);
    }

    /**
     * PNG image of the link as a data URI.
     */
    public function qrCode(Booking $booking): string
    {
        return 'data:image/png;base64,'.base64_encode((new Writer(new GDLibRenderer(800, 2)))->writeString($this->url($booking)));
    }

    /**
     * Reviews open on the first day of the service and take one review per person of the booking.
     *
     * @return array{state: string, opens_on: string|null, received: int, limit: int} state: open, too_early, full, unavailable
     */
    public function state(Booking $booking): array
    {
        $opens = $booking->start_date ?? $booking->check_in;
        $received = Review::query()->where('booking_id', $booking->id)->count();
        $limit = max(1, (int) $booking->adults + (int) $booking->children);

        return [
            'state' => match (true) {
                ! in_array($booking->status, self::REVIEWABLE, true) => 'unavailable',
                $opens !== null && CarbonImmutable::today()->lt($opens) => 'too_early',
                $received >= $limit => 'full',
                default => 'open',
            },
            'opens_on' => $opens?->toDateString(),
            'received' => $received,
            'limit' => $limit,
        ];
    }
}
