<?php

namespace App\Services;

use App\Enums\PaymentStatus;
use App\Models\Booking;
use App\Repositories\Contracts\BookingRepositoryInterface;
use App\Services\Notifications\NotificationContextFactory;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

/**
 * Money still to collect: every live booking with an open amount, when it is due and how late it is, with totals per
 * partner. A booking without any payment owes its deposit by the payment deadline; after it, the balance by its due date.
 */
class DueAmountsService
{
    public const SOON_DAYS = 7;

    /**
     * @var array<string, string>
     */
    public const FILTERS = ['' => 'All', 'overdue' => 'Overdue', 'soon' => 'Due in 7 days', 'later' => 'Due later', 'deposit' => 'Deposit not paid'];

    public function __construct(
        private readonly BookingRepositoryInterface $bookings,
        private readonly NotificationContextFactory $context,
    ) {}

    /**
     * @param  int|null  $partnerId  one partner; 0 = direct clients only
     * @return array{rows: Collection<int, array<string, mixed>>, partners: Collection<int, array<string, mixed>>, totals: array{due: float, count: int, overdue: float, overdue_count: int, soon: float, soon_count: int, longest: array<string, mixed>|null}}
     */
    public function report(?int $partnerId = null, ?string $filter = null): array
    {
        // shortcut: open bookings are computed in PHP, move to SQL when several thousand are open at once.
        $all = $this->bookings->withAmountDue($partnerId)->map(fn (Booking $booking): array => $this->row($booking))->filter(fn (array $row): bool => $row['due'] > 0.01)
            ->sortBy([['days_late', 'desc'], ['due', 'desc']])->values();
        $sum = fn (Collection $rows): float => round((float) $rows->sum('due'), 2);
        [$overdue, $soon] = [$all->where('state', 'overdue'), $all->where('state', 'soon')];

        return [
            'rows' => match ($filter) {
                'overdue', 'soon', 'later' => $all->where('state', $filter)->values(),
                'deposit' => $all->where('stage', 'deposit')->values(),
                default => $all,
            },
            'partners' => $all->groupBy('partner_id')->map(fn (Collection $rows): array => [
                'id' => $rows[0]['partner_id'],
                'name' => $rows[0]['partner'] ?? 'Direct clients',
                'terms' => $rows[0]['terms'],
                'bookings' => $rows->count(),
                'total' => round((float) $rows->sum('total'), 2),
                'paid' => round((float) $rows->sum('paid'), 2),
                'due' => $sum($rows),
                'overdue' => $sum($rows->where('state', 'overdue')),
                'longest' => max(0, (int) $rows->max('days_late')),
            ])->sortByDesc('overdue')->values(),
            'totals' => [
                'due' => $sum($all), 'count' => $all->count(),
                'overdue' => $sum($overdue), 'overdue_count' => $overdue->count(),
                'soon' => $sum($soon), 'soon_count' => $soon->count(),
                'longest' => $overdue->first(),
            ],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function row(Booking $booking): array
    {
        $paid = $booking->paidAmount();
        $stage = $paid > 0 || $booking->payment_status === PaymentStatus::DepositPaid ? 'balance' : 'deposit';
        $dueOn = $stage === 'deposit' ? $booking->payment_due_at : $this->context->balanceDueOn($booking);
        // Positive: days past the due date; negative: days left.
        $late = $dueOn === null ? null : (int) $dueOn->startOfDay()->diffInDays(CarbonImmutable::today(), false);

        return [
            'id' => $booking->id,
            'reference' => $booking->reference,
            'partner_id' => $booking->partner_id,
            'partner' => $booking->partner?->company,
            'terms' => $booking->partner?->balance_due_days !== null ? $booking->partner->balance_due_days.' '.str('day')->plural($booking->partner->balance_due_days).' after the booking' : 'General rule',
            'client' => $booking->lead_name,
            'partner_phone' => $booking->partner?->phone,
            'client_phone' => $booking->lead_phone,
            'product' => (string) ($booking->bookable?->getAttribute('title') ?? $booking->bookable?->getAttribute('name') ?? ''),
            'status' => $booking->status->label(),
            'stage' => $stage,
            'booked_on' => $booking->created_at?->toImmutable(),
            'service_on' => $booking->start_date ?? $booking->check_in,
            'total' => (float) $booking->total,
            'paid' => $paid,
            'due' => $booking->dueAmount(),
            'due_on' => $dueOn,
            'days_late' => $late,
            'state' => match (true) {
                $late === null => 'later',
                $late > 0 => 'overdue',
                $late >= -self::SOON_DAYS => 'soon',
                default => 'later',
            },
        ];
    }
}
