{{--
    Prices card (SRS 3.8, 3.9) inside the product's own form: one grid of nationalities × prices, switched by season.
    The columns are the form's [data-price-field] inputs, which hold the all-year price for everyone; the rest is posted
    as one JSON field, "pricing" (SeasonPricesRequest). Behaviour: modules/pricing.js.
    @param array       $matrix    PriceMatrixService::editorData()
    @param string      $currency  product price currency
    @param string|null $checkUrl  price check endpoint (trips, packages)
    @param bool        $commission  partners get a commission on this product (default true)
--}}
@php
    $config = [
        'groups' => collect($matrix['groups'])->map(fn ($group) => ['id' => $group->id, 'name' => (string) $group->name])->all(),
        'base' => (object) $matrix['base'],
        'seasons' => $matrix['seasons']->map->toEditorRow()->values()->all(),
        'old' => json_decode((string) old('pricing'), true),
        'errors' => (object) collect($errors->getMessages())->filter(fn ($messages, $key) => preg_match('/^(seasons|base)\b/', $key))->map(fn ($messages) => $messages[0])->all(),
    ];
@endphp
<section class="card p-4 sm:p-6" data-pricing data-currency="{{ $currency }}">
    <input type="hidden" name="pricing" data-pricing-json>
    <script type="application/json" data-pricing-config>@json($config, JSON_HEX_TAG | JSON_HEX_AMP)</script>

    <x-admin.section-head icon="calendar" title="Prices" text="Pick a season, then set what each nationality pays.">
        @if ($checkUrl ?? null)
            <a href="#price-check" data-scroll-to="#price-check" class="btn-ghost btn-sm text-primary-700"><x-admin.icon name="calculator" size="18" /> Check a price</a>
        @endif
    </x-admin.section-head>

    <div data-season-timeline class="mt-5" aria-hidden="true"></div>

    <div class="-mx-1 mt-3 flex gap-2 overflow-x-auto px-1 py-1" data-season-tabs role="group" aria-label="Season"></div>

    <div data-season-details class="mt-3 grid grid-cols-2 items-end gap-3 rounded-image bg-sand-50 p-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]" hidden>
        <div class="col-span-2 sm:col-span-1"><label class="form-label text-xs" for="season-name-en">Name (English)</label><input id="season-name-en" type="text" maxlength="80" data-season-input="en" class="form-control" placeholder="High season"></div>
        <div class="col-span-2 sm:col-span-1"><label class="form-label text-xs" for="season-name-it">Name (Italian)</label><input id="season-name-it" type="text" maxlength="80" data-season-input="it" class="form-control" placeholder="Alta stagione"></div>
        <div><label class="form-label text-xs" for="season-from">From</label><input id="season-from" type="text" data-datepicker data-season-input="from" class="form-control"></div>
        <div><label class="form-label text-xs" for="season-to">To</label><input id="season-to" type="text" data-datepicker data-season-input="to" class="form-control"></div>
        <div class="col-span-2 flex min-h-11 flex-wrap items-center gap-x-4 gap-y-2 lg:col-span-1">
            <label class="flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" data-season-input="yearly" class="size-4 accent-primary-700"> Every year</label>
            <label class="flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" data-season-input="active" class="size-4 accent-primary-700"> Active</label>
            <span class="ml-auto flex">
                <button type="button" data-season-copy class="rounded-control p-2.5 text-ink-700 hover:bg-white" aria-label="Duplicate this season" title="Duplicate"><x-admin.icon name="copy" size="18" /></button>
                <button type="button" data-season-delete class="rounded-control p-2.5 text-error hover:bg-error/10" aria-label="Delete this season" title="Delete"><x-admin.icon name="trash" size="18" /></button>
            </span>
        </div>
        <p data-season-problem role="alert" class="col-span-full flex items-center gap-2 text-sm font-medium text-error" hidden><x-admin.icon name="alert" size="16" /> <span></span></p>
    </div>

    <div class="mt-4 flex flex-wrap gap-2 sm:justify-end">
        <button type="button" data-tool="adjust" aria-expanded="false" class="btn-ghost btn-sm flex-1 text-primary-700 sm:flex-none"><x-admin.icon name="percent" size="16" /> Raise or lower</button>
        <button type="button" data-tool="copy" aria-expanded="false" class="btn-ghost btn-sm flex-1 text-primary-700 sm:flex-none"><x-admin.icon name="copy" size="16" /> Copy from season</button>
    </div>

    <div data-tool-panel="adjust" class="mt-3 grid grid-cols-2 items-end gap-3 rounded-image border border-ink-300 p-4 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto]" hidden>
        <div class="col-span-2 sm:col-span-1">
            <label class="form-label text-xs" for="adjust-who">Who</label>
            <select id="adjust-who" data-adjust="who" class="form-control">
                <option value="">All nationalities</option>
                <option value="all">Everyone row</option>
                @foreach ($matrix['groups'] as $group)<option value="{{ $group->id }}">{{ $group->name }}</option>@endforeach
            </select>
        </div>
        <div class="col-span-2 sm:col-span-1">
            <label class="form-label text-xs" for="adjust-how">Change</label>
            <select id="adjust-how" data-adjust="how" class="form-control"><option value="+%">Raise by %</option><option value="-%">Lower by %</option><option value="+">Raise by amount</option><option value="-">Lower by amount</option></select>
        </div>
        <div><label class="form-label text-xs" for="adjust-by">By</label><input id="adjust-by" type="number" min="0" step="0.01" value="10" data-adjust="by" class="form-control"></div>
        <div>
            <label class="form-label text-xs" for="adjust-round">Round to</label>
            <select id="adjust-round" data-adjust="round" class="form-control"><option value="1">Whole numbers</option><option value="5">Nearest 5</option><option value="0.01">Do not round</option></select>
        </div>
        <button type="button" data-adjust-apply class="btn-primary col-span-2 lg:col-span-1"></button>
    </div>

    <div data-tool-panel="copy" class="mt-3 flex flex-wrap items-end gap-3 rounded-image border border-ink-300 p-4" hidden>
        <div class="min-w-48 flex-1"><label class="form-label text-xs" for="copy-source">Replace the prices below with those of</label><select id="copy-source" data-copy-source class="form-control"></select></div>
        <button type="button" data-copy-apply class="btn-primary">Copy prices</button>
    </div>

    <div class="mt-4 sm:overflow-x-auto">
        <table class="price-grid">
            <caption class="sr-only" data-grid-caption></caption>
            <thead><tr data-grid-sections></tr><tr data-grid-head></tr></thead>
            <tbody>
                @foreach ([null, ...$matrix['groups']] as $group)
                    <tr data-who="{{ $group?->id ?? 'all' }}">
                        <th scope="row">
                            <span class="flex items-center gap-2.5">
                                <span @class(['grid size-9 shrink-0 place-items-center rounded-control', 'bg-primary-100 text-primary-700' => ! $group, 'bg-ink-100 text-primary-700' => $group])><x-admin.icon :name="$group ? 'globe' : 'users'" size="18" /></span>
                                <span class="min-w-0">
                                    <span class="block text-sm font-semibold text-ink-900">{{ $group?->name ?? 'Everyone' }}</span>
                                    <span class="block text-xs font-normal text-ink-500">@if (! $group)For nationalities without a price @elseif ($group->is_default)All other countries @else{{ trans_choice('{0} No countries|{1} 1 country|[2,*] :count countries', $matrix['countries'][$group->id] ?? 0) }}@endif</span>
                                </span>
                            </span>
                        </th>
                    </tr>
                @endforeach
            </tbody>
        </table>
    </div>
    <p data-grid-empty class="rounded-image border border-dashed border-ink-300 p-6 text-center text-sm text-ink-500" hidden>Nothing to price yet. Add a private party size or a unit below.</p>
    @foreach (['base_price', 'base_child_price', 'price'] as $field)
        @error($field)<p class="form-error mt-3">{{ $message }}</p>@enderror
    @endforeach
    <p data-grid-error role="alert" class="form-error mt-3" hidden></p>

    <p class="mt-4 flex items-start gap-2 rounded-control bg-ink-100 px-4 py-3 text-sm text-ink-700">
        <x-admin.icon name="info" size="18" class="mt-0.5 shrink-0 text-primary-700" />
        <span>A grey price is inherited: type over it to give a nationality its own, or clear it to inherit again. {{ ($commission ?? true) ? 'Partners pay these prices minus their commission.' : 'Partners pay the same prices.' }}</span>
    </p>
</section>
