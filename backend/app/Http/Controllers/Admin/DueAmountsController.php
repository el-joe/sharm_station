<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Partner;
use App\Services\DueAmountsService;
use Illuminate\Http\Request;
use Illuminate\View\View;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Due amounts report: what clients and partners still owe, the due dates and the delays. Super admins and agents.
 */
class DueAmountsController extends Controller
{
    public function __construct(private readonly DueAmountsService $due) {}

    public function index(Request $request): View
    {
        [$partnerId, $filter] = $this->filters($request);

        return view('admin.reports.due-amounts', [
            'report' => $this->due->report($partnerId, $filter),
            'partnerId' => $partnerId,
            'filter' => $filter,
            'partners' => [0 => 'Direct clients'] + Partner::query()->whereHas('bookings')->orderBy('company')->pluck('company', 'id')->all(),
        ]);
    }

    public function export(Request $request): StreamedResponse
    {
        $rows = $this->due->report(...$this->filters($request))['rows'];

        return response()->streamDownload(function () use ($rows): void {
            $handle = fopen('php://output', 'w');
            fwrite($handle, "\xEF\xBB\xBF");
            fputcsv($handle, ['Booking', 'Partner', 'Client', 'Contact', 'Product', 'Status', 'Booked on', 'Service date', 'Payment terms', 'To pay', 'Total EUR', 'Paid EUR', 'Due EUR', 'Due date', 'Days late'], escape: '');

            foreach ($rows as $row) {
                $cells = [
                    $row['reference'], $row['partner'] ?? 'Direct', $row['client'], $row['partner_phone'] ?? $row['client_phone'], $row['product'], $row['status'], $row['booked_on']?->toDateString(), $row['service_on']?->toDateString(),
                    $row['terms'], ucfirst($row['stage']), $row['total'], $row['paid'], $row['due'], $row['due_on']?->toDateString(), max(0, (int) $row['days_late']),
                ];
                // A leading = + - @ would run as a formula in a spreadsheet.
                fputcsv($handle, array_map(fn ($value) => is_string($value) && preg_match('/^[=+\-@]/', $value) ? "'".$value : $value, $cells), escape: '');
            }

            fclose($handle);
        }, 'due-amounts-'.now()->toDateString().'.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    /**
     * @return array{0: int|null, 1: string|null}
     */
    private function filters(Request $request): array
    {
        $filter = (string) $request->query('show');

        return [$request->filled('partner_id') ? $request->integer('partner_id') : null, $filter !== '' && array_key_exists($filter, DueAmountsService::FILTERS) ? $filter : null];
    }
}
