@php
    $user = auth()->user();
    $finance = $user?->role?->canManagePrices() ?? false;
    $settings = $user?->role?->canManageSettings() ?? false;
    $reports = $user?->role?->canViewReports() ?? false;
    $manageUsers = $user?->role?->canManageUsers() ?? false;
    $pendingReceipts = $finance ? \App\Models\PaymentProof::query()->where('status', \App\Enums\ProofStatus::Pending)->count() : 0;
    $pendingSuggestions = \App\Models\AiSuggestion::query()->where('status', \App\Enums\SuggestionStatus::Pending)->count();
    $isNile = request()->routeIs('admin.trips.*') && (request('type') === 'nile' || request()->route('trip')?->type?->value === 'nile');

    $groups = [
        ['label' => 'Overview', 'icon' => 'overview', 'items' => array_values(array_filter([
            ['label' => 'Dashboard', 'url' => route('admin.dashboard'), 'active' => request()->routeIs('admin.dashboard')],
            $reports ? ['label' => 'Reports', 'url' => route('admin.reports.index'), 'active' => request()->routeIs('admin.reports.index')] : null,
            $reports ? ['label' => 'Due amounts', 'url' => route('admin.reports.due-amounts'), 'active' => request()->routeIs('admin.reports.due-amounts')] : null,
        ]))],
        ['label' => 'Catalogue', 'icon' => 'catalogue', 'items' => array_values(array_filter([
            ['label' => 'Trips', 'url' => route('admin.trips.index'), 'active' => request()->routeIs('admin.trips.*') && ! $isNile],
            ['label' => 'Nile trips', 'url' => route('admin.trips.index', ['type' => 'nile']), 'active' => $isNile],
            ['label' => 'Packages', 'url' => route('admin.packages.index'), 'active' => request()->routeIs('admin.packages.*')],
            ['label' => 'Add-ons', 'url' => route('admin.addons.index'), 'active' => request()->routeIs('admin.addons.*')],
            ['label' => 'Trip categories', 'url' => route('admin.trip-categories.index'), 'active' => request()->routeIs('admin.trip-categories.*')],
            ['label' => 'Card features', 'url' => route('admin.trip-card-features.index'), 'active' => request()->routeIs('admin.trip-card-features.*')],
            ['label' => 'Destinations', 'url' => route('admin.destinations.index'), 'active' => request()->routeIs('admin.destinations.*')],
            $finance ? ['label' => 'Nationality groups', 'url' => route('admin.nationality-groups.index'), 'active' => request()->routeIs('admin.nationality-groups.*')] : null,
        ]))],
        ['label' => 'Accommodation', 'icon' => 'bed', 'items' => [
            ['label' => 'Buildings', 'url' => route('admin.buildings.index'), 'active' => request()->routeIs('admin.buildings.*')],
            ['label' => 'Rooms', 'url' => route('admin.rooms.index'), 'active' => request()->routeIs('admin.rooms.*')],
            ['label' => 'Calendar', 'url' => route('admin.calendar.index'), 'active' => request()->routeIs('admin.calendar.*')],
            ['label' => 'Amenities', 'url' => route('admin.amenities.index'), 'active' => request()->routeIs('admin.amenities.*')],
            ['label' => 'Meal plans', 'url' => route('admin.meal-plans.index'), 'active' => request()->routeIs('admin.meal-plans.*')],
        ]],
        ['label' => 'Sales', 'icon' => 'sales', 'items' => array_values(array_filter([
            $finance ? ['label' => 'Bookings', 'url' => route('admin.bookings.index'), 'active' => request()->routeIs('admin.bookings.*')] : null,
            $finance ? ['label' => 'Receipts review', 'url' => route('admin.receipts.index'), 'active' => request()->routeIs('admin.receipts.*'), 'badge' => $pendingReceipts] : null,
            $finance ? ['label' => 'Payments', 'url' => route('admin.payments.index'), 'active' => request()->routeIs('admin.payments.*')] : null,
            $finance ? ['label' => 'Customers', 'url' => route('admin.customers.index'), 'active' => request()->routeIs('admin.customers.*')] : null,
            $finance ? ['label' => 'Partners', 'url' => route('admin.partners.index'), 'active' => request()->routeIs('admin.partners.*')] : null,
            $finance ? ['label' => 'Coupons', 'url' => route('admin.coupons.index'), 'active' => request()->routeIs('admin.coupons.*')] : null,
            $finance ? ['label' => 'Contact messages', 'url' => route('admin.contact-messages.index'), 'active' => request()->routeIs('admin.contact-messages.*')] : null,
            ['label' => 'Google reviews', 'url' => route('admin.google-reviews.index'), 'active' => request()->routeIs('admin.google-reviews.*')],
        ]))],
        ['label' => 'Transfers', 'icon' => 'car', 'items' => $finance ? [
            ['label' => 'Requests', 'url' => route('admin.transfers.requests.index'), 'active' => request()->routeIs('admin.transfers.requests.*')],
            ['label' => 'Hubs', 'url' => route('admin.transfers.hubs.index'), 'active' => request()->routeIs('admin.transfers.hubs.*')],
            ['label' => 'Vehicles', 'url' => route('admin.transfers.vehicles.index'), 'active' => request()->routeIs('admin.transfers.vehicles.*')],
            ['label' => 'Fixed routes', 'url' => route('admin.transfers.routes.index'), 'active' => request()->routeIs('admin.transfers.routes.*')],
            ['label' => 'Pricing simulator', 'url' => route('admin.transfers.simulator'), 'active' => request()->routeIs('admin.transfers.simulator')],
        ] : []],
        ['label' => 'Content', 'icon' => 'pen', 'items' => [
            ['label' => 'Pages, blog and FAQ', 'url' => route('admin.content.index'), 'active' => request()->routeIs('admin.content.*') && ! request()->routeIs('admin.content.hero-slides.*', 'admin.content.offers.*')],
            ['label' => 'Hero slides', 'url' => route('admin.content.hero-slides.index'), 'active' => request()->routeIs('admin.content.hero-slides.*')],
            ['label' => 'Offers', 'url' => route('admin.content.offers.index'), 'active' => request()->routeIs('admin.content.offers.*')],
            ['label' => 'Guest reviews', 'url' => route('admin.reviews.index'), 'active' => request()->routeIs('admin.reviews.*'), 'badge' => \App\Models\Review::query()->where('status', 'pending')->count() ?: null],
            ['label' => 'AI suggestions', 'url' => route('admin.ai-suggestions.index'), 'active' => request()->routeIs('admin.ai-suggestions.*'), 'badge' => $pendingSuggestions],
        ]],
        ['label' => 'Settings', 'icon' => 'settings', 'items' => array_values(array_filter([
            $settings ? ['label' => 'General', 'url' => route('admin.settings.edit'), 'active' => request()->routeIs('admin.settings.*')] : null,
            $finance ? ['label' => 'Commissions', 'url' => route('admin.commissions.edit'), 'active' => request()->routeIs('admin.commissions.*')] : null,
            $finance ? ['label' => 'Payment methods', 'url' => route('admin.payment-methods.index'), 'active' => request()->routeIs('admin.payment-methods.*')] : null,
            $finance ? ['label' => 'Currencies', 'url' => route('admin.currencies.index'), 'active' => request()->routeIs('admin.currencies.*')] : null,
            $settings ? ['label' => 'MCP access', 'url' => route('admin.mcp.index'), 'active' => request()->routeIs('admin.mcp.*')] : null,
            $settings ? ['label' => 'Notifications', 'url' => route('admin.notifications.index'), 'active' => request()->routeIs('admin.notifications.*')] : null,
            ['label' => 'Security (2FA)', 'url' => route('admin.two-factor.show'), 'active' => request()->routeIs('admin.two-factor.*')],
            $manageUsers ? ['label' => 'Users and roles', 'url' => route('admin.users.index'), 'active' => request()->routeIs('admin.users.*')] : null,
            $manageUsers ? ['label' => 'Activity log', 'url' => route('admin.activity.index'), 'active' => request()->routeIs('admin.activity.*')] : null,
        ]))],
    ];
@endphp
<aside id="admin-sidebar" class="admin-sidebar fixed inset-y-0 left-0 z-40 flex w-60 -translate-x-full flex-col bg-brand-navy-900 text-white transition-[width,transform] duration-200 lg:translate-x-0" aria-label="Main navigation">
    <div class="flex h-16 shrink-0 items-center justify-between gap-2 pr-3 pl-3">
        <a href="{{ route('admin.dashboard') }}" class="flex items-center gap-2" aria-label="Sharm Station Viaggi back office">
            {{-- Wordmark: sun over waves (same mark as the public site Logo). --}}
            <svg viewBox="0 0 40 40" class="size-9 shrink-0" aria-hidden="true">
                <circle cx="20" cy="20" r="18" fill="none" stroke="#ee8431" stroke-width="2.5" />
                <path d="M8 19a12 12 0 0 1 24 0z" fill="#ee8431" />
                <path d="M6 24c4-2 8 2 14 0s10-2 14 0M8 29c4-2 8 2 12 0s8-2 12 0" fill="none" stroke="#ee8431" stroke-width="2" stroke-linecap="round" />
            </svg>
            <span class="nav-text flex flex-col leading-none">
                <span class="text-[17px] font-bold tracking-tight text-white">Sharm</span>
                <span class="text-[17px] font-medium tracking-tight text-gold-500">Station</span>
                <span class="font-display text-[10px] text-white/80 italic">Viaggi</span>
            </span>
        </a>
        <button type="button" class="sidebar-toggle hidden rounded-control p-1.5 text-white/70 hover:bg-white/10 hover:text-white lg:inline-flex" data-sidebar-collapse aria-expanded="true" aria-label="Collapse sidebar">
            <x-admin.icon name="chevron-left" class="transition-transform" />
        </button>
        <button type="button" class="rounded-control p-1.5 text-white/70 hover:bg-white/10 lg:hidden" data-drawer-close aria-label="Close menu">
            <x-admin.icon name="x" />
        </button>
    </div>

    <nav class="flex-1 overflow-y-auto px-3 pb-6">
        <ul class="space-y-0.5">
            @foreach ($groups as $index => $group)
                @if (isset($group['items']))
                    @continue(count($group['items']) === 0)
                    @php($open = collect($group['items'])->contains('active', true))
                    <li>
                        <button type="button" data-nav-group aria-expanded="{{ $open ? 'true' : 'false' }}" aria-controls="nav-group-{{ $index }}"
                                class="flex min-h-11 w-full items-center gap-3 rounded-control px-3 text-base text-white hover:bg-white/10"
                                title="{{ $group['label'] }}">
                            <x-admin.icon :name="$group['icon']" />
                            <span class="nav-text flex-1 text-left">{{ $group['label'] }}</span>
                            <x-admin.icon name="chevron-down" size="16" class="nav-chevron text-white/80 transition-transform" />
                        </button>
                        <ul id="nav-group-{{ $index }}" class="nav-group-items space-y-0.5 {{ $open ? '' : 'hidden' }}">
                            @foreach ($group['items'] as $item)
                                <li>
                                    <a href="{{ $item['url'] }}" @if ($item['active']) aria-current="page" @endif
                                       class="flex min-h-10 items-center gap-2 rounded-control pr-3 pl-12 text-sm {{ $item['active'] ? 'bg-primary-700 font-medium text-white' : 'text-white/85 hover:bg-white/10 hover:text-white' }}">
                                        <span class="flex-1">{{ $item['label'] }}</span>
                                        @if (($item['badge'] ?? 0) > 0)
                                            <span class="grid h-5 min-w-5 place-items-center rounded-pill bg-cta-600 px-1.5 text-[11px] font-semibold text-white" aria-label="{{ $item['badge'] }} pending">{{ $item['badge'] }}</span>
                                        @endif
                                    </a>
                                </li>
                            @endforeach
                        </ul>
                    </li>
                @else
                    <li>
                        <a href="{{ route($group['route'], $group['params'] ?? []) }}" @if ($group['active']) aria-current="page" @endif title="{{ $group['label'] }}"
                           class="flex min-h-11 items-center gap-3 rounded-control px-3 text-base {{ $group['active'] ? 'bg-primary-700 text-white' : 'text-white hover:bg-white/10' }}">
                            <x-admin.icon :name="$group['icon']" />
                            <span class="nav-text">{{ $group['label'] }}</span>
                        </a>
                    </li>
                @endif
            @endforeach
        </ul>
    </nav>
</aside>
