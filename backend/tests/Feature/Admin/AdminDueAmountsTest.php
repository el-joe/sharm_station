<?php

use App\Enums\BookingStatus;
use App\Enums\PaymentRecordStatus;
use App\Enums\PaymentStatus;
use App\Enums\PaymentType;
use App\Enums\UserRole;
use App\Models\Booking;
use App\Models\Partner;
use App\Models\Payment;
use App\Services\DashboardService;
use App\Services\DueAmountsService;
use App\Services\ScheduledNotificationService;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Collection;

beforeEach(function () {
    $this->withoutVite();
    $this->travelTo(CarbonImmutable::parse('2026-12-15 10:00'));
    $this->partner = Partner::factory()->create(['company' => 'Alpha Travel', 'balance_due_days' => 14]);
    $open = ['total' => 400, 'deposit_amount' => 100, 'balance_amount' => 300, 'payment_status' => PaymentStatus::DepositPaid, 'status' => BookingStatus::Confirmed];

    // The service is over and the balance was never paid: still owed, 34 days late.
    $this->late = Booking::factory()->create([...$open, 'partner_id' => $this->partner->id, 'status' => BookingStatus::Completed, 'start_date' => '2026-11-20', 'balance_due_on' => '2026-11-11']);
    $this->soon = Booking::factory()->create([...$open, 'partner_id' => $this->partner->id, 'start_date' => '2027-01-20', 'balance_due_on' => '2026-12-18']);
    $this->unpaid = Booking::factory()->create([...$open, 'partner_id' => null, 'status' => BookingStatus::AwaitingPayment, 'payment_status' => PaymentStatus::AwaitingPayment, 'start_date' => '2027-02-20', 'payment_due_at' => '2027-01-10 10:00']);
    Booking::factory()->create([...$open, 'status' => BookingStatus::FullyPaid, 'payment_status' => PaymentStatus::FullyPaid]);
    Booking::factory()->create([...$open, 'status' => BookingStatus::Cancelled]);
});

test('the report lists every open amount with its due date and delay, totals and partners', function () {
    $report = app(DueAmountsService::class)->report();

    expect($report['rows']->pluck('reference')->all())->toBe([$this->late->reference, $this->soon->reference, $this->unpaid->reference])
        ->and($report['rows'][0])->toMatchArray(['state' => 'overdue', 'days_late' => 34, 'due' => 300.0, 'paid' => 100.0])
        ->and($report['rows'][2])->toMatchArray(['stage' => 'deposit', 'due' => 400.0, 'state' => 'later'])
        ->and($report['totals'])->toMatchArray(['due' => 1000.0, 'overdue' => 300.0, 'overdue_count' => 1, 'soon' => 300.0])
        ->and($report['partners'][0])->toMatchArray(['name' => 'Alpha Travel', 'terms' => '14 days after the booking', 'bookings' => 2, 'due' => 600.0, 'overdue' => 300.0, 'longest' => 34]);
});

test('staff filter the page and export it; editors have no access', function () {
    $this->actingAs(staffUser())->get(route('admin.reports.due-amounts'))->assertOk()->assertSee('34 days late')->assertSee('Alpha Travel')->assertSee('in 3 days');
    $this->get(route('admin.reports.due-amounts', ['partner_id' => 0]))->assertOk()->assertSee($this->unpaid->reference)->assertDontSee($this->late->reference);
    $csv = $this->get(route('admin.reports.due-amounts.export', ['show' => 'overdue']))->assertOk()->streamedContent();
    expect($csv)->toContain($this->late->reference)->toContain(',34')->not->toContain($this->soon->reference);

    $this->actingAs(staffUser(UserRole::Editor))->get(route('admin.reports.due-amounts'))->assertForbidden();
});

test('a balance still owed after the service stays in the overdue alert and on the dashboard', function () {
    expect(app(ScheduledNotificationService::class)->sendOverdueBalanceAlert())->toBe(1)
        ->and(collect(app(DashboardService::class)->needsAttention())->pluck('title')->all())->toContain('1 booking past its due date');
});

test('a goodwill refund on a booking paid in full is not owed again', function () {
    $booking = new Booking(['total' => 500]);
    $booking->forceFill(['status' => BookingStatus::FullyPaid, 'payment_status' => PaymentStatus::PartiallyRefunded]);
    $booking->setRelation('payments', new Collection([
        (new Payment)->forceFill(['type' => PaymentType::Balance, 'status' => PaymentRecordStatus::Succeeded, 'amount' => 500]),
        (new Payment)->forceFill(['type' => PaymentType::Refund, 'status' => PaymentRecordStatus::Succeeded, 'amount' => 100]),
    ]));

    expect($booking->dueAmount())->toBe(0.0)
        ->and($booking->forceFill(['status' => BookingStatus::Confirmed])->dueAmount())->toBe(100.0);
});
