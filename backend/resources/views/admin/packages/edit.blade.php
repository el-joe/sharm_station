@php
    use App\Enums\PackagePriceMode;
    use App\Enums\PublishStatus;

    $title = $package->exists ? (string) $package->title : 'New package';
    $lines = fn (string $key): array => collect($package->getTranslations($key))->map(fn ($items) => implode("\n", (array) $items))->all();

    $stageRows = old('stages') !== null ? array_values(old('stages')) : $package->stages->map(fn ($stage) => [
        'destination_id' => $stage->destination_id,
        'days' => $stage->days,
        'nights' => $stage->nights,
        'trips' => $stage->stageTrips->map(fn ($trip) => ['trip_id' => $trip->trip_id, 'day_number' => $trip->day_number])->all(),
    ])->all();
    $transferRows = old('transfers') !== null ? array_values(old('transfers')) : $package->includedTransfers->map(fn ($transfer) => [
        'day_number' => $transfer->day_number, 'time' => $transfer->time, 'from_place' => $transfer->from_place,
        'to_place' => $transfer->to_place, 'vehicle_type' => $transfer->vehicle_type?->value,
    ])->all();

    $currency = old('price_currency', $package->price_currency ?? 'EUR');
    $childPolicy = $package->childPolicy?->load('bands');

    $tabs = [
        'tab-basics' => 'Basics',
        'tab-programme' => 'Stages and days',
        'tab-transfers' => 'Included transfers',
        'tab-pricing' => 'Pricing',
        'tab-addons' => 'Add-ons',
    ];
@endphp
<x-admin.layout :title="$title">
    <x-admin.page-header :title="$title" :breadcrumbs="['Catalogue' => null, 'Packages' => route('admin.packages.index'), $title => null]"
                         :subtitle="$package->exists ? $package->days.' days · '.$package->stages->count().' stages · '.$package->status->label() : 'Build the programme from existing trips.'">
        <x-slot:actions>
            @if ($package->exists)
                <form method="POST" action="{{ route('admin.packages.destroy', $package) }}" data-confirm="Delete “{{ $title }}”? This cannot be undone.">
                    @csrf @method('DELETE')
                    <button type="submit" class="btn-ghost text-error">Delete</button>
                </form>
            @endif
            <button type="submit" form="package-form" class="btn-cta">{{ $package->exists ? 'Save changes' : 'Create package' }}</button>
        </x-slot:actions>
    </x-admin.page-header>

    <div data-tabs data-tabs-hash>
        <div role="tablist" aria-label="Package builder sections" class="mb-5 flex overflow-x-auto overflow-y-hidden border-b border-ink-300/60">
            @foreach ($tabs as $id => $label)
                <button type="button" role="tab" id="{{ $id }}-tab" aria-controls="{{ $id }}" aria-selected="{{ $loop->first ? 'true' : 'false' }}" class="tab-link">{{ $label }}</button>
            @endforeach
        </div>

        <form id="package-form" method="POST" enctype="multipart/form-data" action="{{ $package->exists ? route('admin.packages.update', $package) : route('admin.packages.store') }}" novalidate>
            @csrf
            @if ($package->exists) @method('PUT') @endif
            <input type="hidden" name="_tab" value="tab-basics">

            {{-- Basics --}}
            <div role="tabpanel" id="tab-basics" aria-labelledby="tab-basics-tab" class="space-y-4">
                <x-admin.form-section title="Basics" description="Title, summary and description in English and Italian.">
                    <x-admin.translatable name="title" label="Title" :value="$package->getTranslations('title')" required-locale="en" />
                    <x-admin.input name="slug" label="Slug (English)" :value="$package->slug" hint="The end of the page address. Leave empty to generate from the English title." span="md:col-span-3" />
                    <x-admin.input name="slug_it" label="Slug (Italiano)" :value="$package->slug_it" hint="Address of the Italian page. Leave empty to use the English slug." lang="it" span="md:col-span-3" />
                    <x-admin.translatable name="summary" label="Summary" type="textarea" :rows="2" :value="$package->getTranslations('summary')" />
                    <x-admin.translatable name="description" label="Description" type="textarea" :rows="5" :value="$package->getTranslations('description')" />
                </x-admin.form-section>

                <x-admin.form-section title="Duration and visibility">
                    <x-admin.select name="destination_id" label="Main destination" :options="$destinations" :selected="$package->destination_id" placeholder="First stage destination" data-s2-clear span="md:col-span-2" />
                    <x-admin.input name="days" label="Days" type="number" min="1" :value="$package->days" span="md:col-span-1" required />
                    <x-admin.input name="nights" label="Nights" type="number" min="0" :value="$package->nights" span="md:col-span-1" />
                    <x-admin.select name="status" label="Status" :options="PublishStatus::options()" :selected="$package->status ?? PublishStatus::Draft" :select2="false" span="md:col-span-2" />
                    <x-admin.duration name="free_cancellation_hours" label="Free cancellation until" :value="$package->free_cancellation_hours" :units="['Hours' => 1, 'Days' => 24, 'Months' => 720]" placeholder="None" hint="Before the package starts. A month counts as 30 days." span="md:col-span-2" />
                    <x-admin.switch name="featured" label="Featured" description="Shown on the home page" :checked="$package->featured" span="md:col-span-2" />
                </x-admin.form-section>

                <x-admin.form-section title="Photos" description="The cover is used on package cards and at the top of the package page; the gallery fills the photo section, in this order.">
                    <x-admin.image-upload name="cover_image" label="Cover image" :value="$package->cover_image" />
                    <x-admin.gallery-upload :rows="\App\Services\MediaService::editorRows($package)" />
                </x-admin.form-section>

                <x-admin.form-section title="Highlights, included and excluded" description="One item per line. Transfers are always listed as included.">
                    <x-admin.translatable name="highlights" label="Highlights" type="textarea" :rows="3" :value="$lines('highlights')" span="md:col-span-2" />
                    <x-admin.translatable name="included" label="Included" type="textarea" :rows="3" :value="$lines('included')" span="md:col-span-2" />
                    <x-admin.translatable name="excluded" label="Excluded" type="textarea" :rows="3" :value="$lines('excluded')" span="md:col-span-2" />
<x-admin.switch name="cancellation_from_page" label="Use the Cancellation policy page" description="Show the text of Content → Pages → Cancellation policy instead of the text below" :checked="$package->cancellation_from_page" span="md:col-span-6" />
                    <x-admin.translatable name="cancellation_policy" label="Cancellation policy (own text)" type="textarea" :rows="2" :value="$package->getTranslations('cancellation_policy')" />
                </x-admin.form-section>

                @include('admin.partials.product-seo', ['seo' => $package->seo, 'description' => 'Search result title and description. Defaults to the package title and summary.'])
            </div>

            {{-- Stages --}}
            <div role="tabpanel" id="tab-programme" aria-labelledby="tab-programme-tab" hidden>
                <x-admin.card title="Stages" subtitle="Consecutive stages; their days must add up to the package days. Place existing trips on the days of each stage (more than one per day is allowed). Hotels are automatic: for every stage with nights the website offers all published hotels of its destination (Accommodation → Buildings / Rooms), with their own prices, seasons and policies.">
                    <div data-repeater data-placeholder="__STAGE__" data-sortable>
                        <div data-repeater-list class="space-y-3">
                            @foreach ($stageRows as $stageIndex => $stage)
                                @include('admin.packages.partials.stage-row', ['stageIndex' => (string) $stageIndex, 'stage' => $stage])
                            @endforeach
                        </div>
                        <p data-repeater-empty class="rounded-control border border-dashed border-ink-300 p-6 text-center text-sm text-ink-500" @if ($stageRows !== []) hidden @endif>No stages yet.</p>
                        @error('stages')<p class="form-error mt-2">{{ $message }}</p>@enderror
                        <template data-repeater-template>
                            @include('admin.packages.partials.stage-row', ['stageIndex' => '__STAGE__', 'stage' => []])
                        </template>
                        <button type="button" data-repeater-add class="btn-primary mt-4"><x-admin.icon name="plus" size="18" /> Add stage</button>
                    </div>
                </x-admin.card>
            </div>

            {{-- Included transfers --}}
            <div role="tabpanel" id="tab-transfers" aria-labelledby="tab-transfers-tab" hidden>
                <x-admin.card title="Included transfers" subtitle="Airport pick-up, drop-off and transfers between stages. Never charged: each booking creates one task per row (day = package day).">
                    <div data-repeater>
                        <div data-repeater-list>
                            @foreach ($transferRows as $index => $row)
                                @include('admin.packages.partials.transfer-row', ['index' => (string) $index, 'row' => $row])
                            @endforeach
                        </div>
                        <p data-repeater-empty class="py-4 text-sm text-ink-500" @if ($transferRows !== []) hidden @endif>No included transfers.</p>
                        <template data-repeater-template>
                            @include('admin.packages.partials.transfer-row', ['index' => '__INDEX__', 'row' => []])
                        </template>
                        <button type="button" data-repeater-add class="btn-primary mt-4"><x-admin.icon name="plus" size="18" /> Add transfer</button>
                    </div>
                </x-admin.card>
            </div>

            {{-- Pricing: prices, children and booking rules, saved with the package (SavesPricing) --}}
            <div role="tabpanel" id="tab-pricing" aria-labelledby="tab-pricing-tab" class="space-y-4" hidden>
                <section class="card p-4 sm:p-6">
                    <x-admin.section-head icon="euro" title="How the price is made" />
                    <div class="mt-5 grid grid-cols-1 gap-5 md:grid-cols-6">
                        <x-admin.segmented name="price_mode" :selected="$package->price_mode ?? PackagePriceMode::Fixed" :options="[
                            'fixed' => ['Own prices', 'Set them below, per nationality and season'],
                            'computed' => ['From its trips', 'Their prices on each date, minus a discount'],
                        ]" />
                        <div data-show-when="[name=price_mode]=computed" class="md:col-span-2">
                            <x-admin.input name="discount_percent" label="Discount on the trips" type="number" step="0.01" min="0" max="100" suffix="%" :value="$package->discount_percent" span="" />
                        </div>
                    </div>
                </section>

                <div data-show-when="[name=price_mode]=fixed">
                    <input type="hidden" name="base_price" value="{{ old('base_price', $package->base_price) }}" data-price-field="adult_price" data-label="Adult" @error('base_price') data-invalid @enderror>
                    <input type="hidden" name="base_child_price" value="{{ old('base_child_price', $package->base_child_price) }}" data-price-field="child_price" data-label="Child">
                    @include('admin.partials.price-matrix', ['checkUrl' => $package->exists ? route('admin.packages.price-check', $package) : null])
                </div>

                <div class="grid items-start gap-4 xl:grid-cols-2">
                    @include('admin.partials.child-policy', ['policy' => $childPolicy, 'toggle' => ['Price children by age', 'Switch off to charge every child the same', $childPolicy !== null || ! $package->exists]])
                    <div class="space-y-4">
                        <section class="card p-4 sm:p-6">
                            <x-admin.section-head icon="overview" title="Booking rules" text="Packages are booked per person." />
                            <div class="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
                                <x-admin.switch name="private_enabled" label="Private bookings" :checked="$package->private_enabled" span="" />
                                <x-admin.switch name="group_enabled" label="Group bookings" :checked="$package->group_enabled" span="" />
                                <x-admin.input name="min_persons" label="Minimum people" type="number" min="1" :value="$package->min_persons" span="" />
                                <x-admin.input name="max_persons" label="Maximum people" type="number" min="1" :value="$package->max_persons" placeholder="No limit" span="" />
                                <x-admin.input name="deposit_percent" label="Deposit" type="number" step="0.01" min="0" max="100" suffix="%" :value="$package->deposit_percent" span="" />
                                <x-admin.select name="price_currency" label="Prices entered in" :options="\App\Enums\Currency::productPriceOptions()" :selected="$currency" :select2="false" hint="Clients see other currencies at the current rate" span="" />
                            </div>
                        </section>
                        @if ($package->exists)
                            @include('admin.partials.price-check', ['checkUrl' => route('admin.packages.price-check', $package)])
                        @endif
                    </div>
                </div>
            </div>

            {{-- Add-ons --}}
            <div role="tabpanel" id="tab-addons" aria-labelledby="tab-addons-tab" hidden>
                <x-admin.form-section title="Add-ons" description="Reusable add-ons from the library, offered in the booking widget.">
                    <x-admin.select name="addon_ids[]" label="Attached add-ons" :options="$addons" :selected="$package->addons->pluck('id')->all()" multiple placeholder="Search add-ons" span="md:col-span-6" />
                </x-admin.form-section>
            </div>
        </form>
    </div>
</x-admin.layout>
