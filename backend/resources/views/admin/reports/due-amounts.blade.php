@php
    use App\Services\DueAmountsService;
    use Illuminate\Support\Number;
    $eur = fn ($amount) => Number::currency((float) $amount, 'EUR', 'en');
    $totals = $report['totals'];
    $query = fn (array $extra = []) => array_filter(['partner_id' => $partnerId, 'show' => $filter, ...$extra], fn ($value) => $value !== null && $value !== '');
@endphp
<x-admin.layout title="Due amounts">
    <x-admin.page-header title="Due amounts" :breadcrumbs="['Overview' => route('admin.dashboard'), 'Reports' => route('admin.reports.index'), 'Due amounts' => null]"
                         subtitle="What partners and clients still owe, when it is due and how late it is. Cancelled and refunded bookings excluded · EUR">
        <x-slot:actions><a href="{{ route('admin.reports.due-amounts.export', $query()) }}" class="btn-ghost"><x-admin.icon name="download" size="16" /> CSV</a></x-slot:actions>
    </x-admin.page-header>

    <div class="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <x-admin.kpi label="Total due" :value="$eur($totals['due'])" icon="wallet" :hint="$totals['count'].' '.str('booking')->plural($totals['count'])" />
        <x-admin.kpi label="Overdue" :value="$eur($totals['overdue'])" icon="receipt" :hint="$totals['overdue_count'].' '.str('booking')->plural($totals['overdue_count'])" />
        <x-admin.kpi label="Due in 7 days" :value="$eur($totals['soon'])" icon="calendar" :hint="$totals['soon_count'].' '.str('booking')->plural($totals['soon_count'])" />
        <x-admin.kpi label="Longest delay" :value="$totals['longest'] ? $totals['longest']['days_late'].' '.str('day')->plural($totals['longest']['days_late']) : 'None'" icon="clock"
                     :hint="$totals['longest'] ? $totals['longest']['reference'].' · '.($totals['longest']['partner'] ?? $totals['longest']['client']) : null" />
    </div>

    <x-admin.card title="By partner" subtitle="Payment terms are set on the partner page (days to pay the balance) and apply to bookings made after they are set." :padding="false" class="mt-4">
        <div class="overflow-x-auto">
            <table class="admin-table min-w-[820px]">
                <thead><tr><th scope="col">Partner</th><th scope="col">Payment terms</th><th scope="col" class="text-right">Bookings</th><th scope="col" class="text-right">Total</th><th scope="col" class="text-right">Paid</th><th scope="col" class="text-right">Due</th><th scope="col" class="text-right">Overdue</th><th scope="col" class="text-right">Longest delay</th></tr></thead>
                <tbody>
                    @forelse ($report['partners'] as $row)
                        <tr>
                            <td class="font-medium">@if ($row['id'])<a href="{{ route('admin.partners.show', $row['id']) }}" class="hover:underline">{{ $row['name'] }}</a>@else{{ $row['name'] }}@endif</td>
                            <td>{{ $row['terms'] }}</td>
                            <td class="text-right tabular-nums"><a href="{{ route('admin.reports.due-amounts', ['partner_id' => $row['id'] ?? 0]) }}#bookings" class="btn-link">{{ $row['bookings'] }}</a></td>
                            <td class="text-right tabular-nums">{{ $eur($row['total']) }}</td>
                            <td class="text-right tabular-nums">{{ $eur($row['paid']) }}</td>
                            <td class="text-right font-semibold tabular-nums">{{ $eur($row['due']) }}</td>
                            <td @class(['text-right tabular-nums', 'font-semibold text-error' => $row['overdue'] > 0])>{{ $eur($row['overdue']) }}</td>
                            <td class="text-right tabular-nums">{{ $row['longest'] > 0 ? $row['longest'].' '.str('day')->plural($row['longest']) : '—' }}</td>
                        </tr>
                    @empty
                        <tr><td colspan="8" class="py-6 text-center text-ink-500">Nothing to collect.</td></tr>
                    @endforelse
                </tbody>
            </table>
        </div>
    </x-admin.card>

    <x-admin.card title="Bookings" :padding="false" class="mt-4" id="bookings">
        <div class="flex flex-wrap items-end gap-3 border-b border-ink-100 p-4">
            <nav aria-label="Show" class="flex flex-wrap gap-2">
                @foreach (DueAmountsService::FILTERS as $key => $label)
                    <a href="{{ route('admin.reports.due-amounts', $query(['show' => $key])) }}#bookings" @if (($filter ?? '') === $key) aria-current="page" @endif
                       class="rounded-pill border px-3 py-1.5 text-sm {{ ($filter ?? '') === $key ? 'border-primary-700 bg-primary-700 text-white' : 'border-ink-300 bg-white text-ink-700 hover:bg-ink-100' }}">{{ $label }}</a>
                @endforeach
            </nav>
            <form method="GET" action="{{ route('admin.reports.due-amounts') }}" class="w-full sm:ml-auto sm:w-64">
                @if ($filter)<input type="hidden" name="show" value="{{ $filter }}">@endif
                <x-admin.select name="partner_id" label="Partner" :options="$partners" :selected="$partnerId" placeholder="All partners and clients" data-s2-clear onchange="this.form.submit()" span="" />
                <noscript><button type="submit" class="btn-primary mt-2">Show</button></noscript>
            </form>
        </div>
        <div class="overflow-x-auto">
            <table class="admin-table min-w-[980px]">
                <thead><tr><th scope="col">Booking</th><th scope="col">Partner / client</th><th scope="col">Booked</th><th scope="col">Service date</th><th scope="col" class="text-right">Total</th><th scope="col" class="text-right">Paid</th><th scope="col" class="text-right">Due</th><th scope="col">Due date</th><th scope="col">Delay</th></tr></thead>
                <tbody>
                    @forelse ($report['rows'] as $row)
                        <tr>
                            <td><a href="{{ route('admin.bookings.show', $row['id']) }}" class="font-semibold text-primary-700 hover:underline">{{ $row['reference'] }}</a><span class="block max-w-56 truncate text-xs text-ink-500">{{ $row['product'] }}</span></td>
                            <td>{{ implode(' · ', array_filter([$row['partner'] ?? 'Direct', $row['partner_phone']])) }}<span class="block text-xs text-ink-500">{{ implode(' · ', array_filter([$row['client'], $row['client_phone']])) }}</span></td>
                            <td class="whitespace-nowrap">{{ $row['booked_on']?->format('j M Y') }}</td>
                            <td class="whitespace-nowrap">{{ $row['service_on']?->format('j M Y') ?? '—' }}</td>
                            <td class="text-right tabular-nums">{{ $eur($row['total']) }}</td>
                            <td class="text-right tabular-nums">{{ $eur($row['paid']) }}</td>
                            <td class="text-right font-semibold tabular-nums">{{ $eur($row['due']) }}<span class="block text-xs font-normal text-ink-500">{{ $row['stage'] === 'deposit' ? 'Nothing paid yet' : 'Balance' }}</span></td>
                            <td class="whitespace-nowrap">{{ $row['due_on']?->format('j M Y') ?? '—' }}</td>
                            <td class="whitespace-nowrap">
                                @if ($row['state'] === 'overdue')
                                    <span class="chip bg-error/10 text-error">{{ $row['days_late'] }} {{ str('day')->plural($row['days_late']) }} late</span>
                                @elseif ($row['days_late'] === 0)
                                    <span class="chip bg-gold-500/15 text-ink-900">Due today</span>
                                @elseif ($row['days_late'] !== null)
                                    <span class="chip {{ $row['state'] === 'soon' ? 'bg-gold-500/15 text-ink-900' : 'bg-success/10 text-success' }}">in {{ abs($row['days_late']) }} {{ str('day')->plural(abs($row['days_late'])) }}</span>
                                @else
                                    —
                                @endif
                            </td>
                        </tr>
                    @empty
                        <tr><td colspan="9" class="py-6 text-center text-ink-500">No bookings here.</td></tr>
                    @endforelse
                </tbody>
            </table>
        </div>
    </x-admin.card>
</x-admin.layout>
