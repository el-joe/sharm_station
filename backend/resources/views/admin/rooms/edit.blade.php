@php
    use App\Enums\RoomPricingMode;
    use App\Enums\RoomStatus;
    use App\Enums\RoomType;
    $title = $room->exists ? (string) $room->name : 'New room';
@endphp
<x-admin.layout :title="$title">
    <x-admin.page-header :title="$title" :breadcrumbs="['Accommodation' => null, 'Rooms' => route('admin.rooms.index', array_filter(['building_id' => $room->building_id])), $title => null]"
                         :subtitle="$room->exists ? ($room->building?->name.' · '.$room->room_type->label().($room->number ? ' · Room '.$room->number : '')) : null">
        <x-slot:actions>
            @if ($room->exists)
                <a href="{{ route('admin.rooms.calendar', $room) }}" class="btn-primary"><x-admin.icon name="calendar" size="18" /> Calendar</a>
            @endif
            <button type="submit" form="room-form" class="btn-cta">{{ $room->exists ? 'Save changes' : 'Create room' }}</button>
        </x-slot:actions>
    </x-admin.page-header>

    <div data-tabs data-tabs-hash>
        <div role="tablist" aria-label="Room editor sections" class="mb-5 flex overflow-x-auto overflow-y-hidden border-b border-ink-300/60">
            <button type="button" role="tab" id="tab-details-tab" aria-controls="tab-details" aria-selected="true" class="tab-link">Details</button>
            <button type="button" role="tab" id="tab-pricing-tab" aria-controls="tab-pricing" aria-selected="false" class="tab-link">Pricing</button>
            @if ($room->exists)
                <button type="button" role="tab" id="tab-ical-tab" aria-controls="tab-ical" aria-selected="false" class="tab-link">Calendar sync</button>
            @endif
        </div>

        <form id="room-form" method="POST" enctype="multipart/form-data" action="{{ $room->exists ? route('admin.rooms.update', $room) : route('admin.rooms.store') }}" novalidate>
            @csrf
            @if ($room->exists) @method('PUT') @endif
            <input type="hidden" name="_tab" value="tab-details">

            <div role="tabpanel" id="tab-details" aria-labelledby="tab-details-tab" class="space-y-4">
                <x-admin.form-section title="Room">
                    <x-admin.select name="building_id" label="Building" :options="$buildings" :selected="$room->building_id" placeholder="Choose a building" required span="md:col-span-3" />
                    <x-admin.select name="room_type" label="Room type" :options="RoomType::options()" :selected="$room->room_type" :select2="false" span="md:col-span-2" />
                    <x-admin.input name="number" label="Number" :value="$room->number" span="md:col-span-1" />
                    <x-admin.translatable name="name" label="Name" :value="$room->getTranslations('name')" span="md:col-span-4" required-locale="en" />
                    <x-admin.select name="status" label="Status" :options="RoomStatus::options()" :selected="$room->status" :select2="false" span="md:col-span-2" />
                </x-admin.form-section>
                <x-admin.form-section title="Capacity and beds">
                    <x-admin.input name="max_adults" label="Max adults" type="number" min="1" :value="$room->max_adults" span="md:col-span-2" />
                    <x-admin.input name="max_children" label="Max children" type="number" min="0" :value="$room->max_children" span="md:col-span-2" />
                    <x-admin.input name="max_total" label="Max total" type="number" min="1" :value="$room->max_total" span="md:col-span-2" />
                    <x-admin.translatable name="beds" label="Bed configuration" :value="$room->getTranslations('beds')" span="md:col-span-3" />
                    <x-admin.translatable name="view" label="View" :value="$room->getTranslations('view')" span="md:col-span-3" />
                    <x-admin.input name="size_m2" label="Size" type="number" min="1" suffix="m²" :value="$room->size_m2" span="md:col-span-2" />
                    <x-admin.input name="units" label="Number of units" type="number" min="1" max="500" :value="$room->units ?? 1" hint="Identical rooms of this kind. Guests can book up to this many for the same nights." span="md:col-span-2" />
                    <x-admin.input name="sort" label="Sort order" type="number" min="0" :value="$room->sort ?? 0" span="md:col-span-2" />
                </x-admin.form-section>
                <x-admin.form-section title="Description and amenities">
                    <x-admin.translatable name="description" label="Description" type="textarea" :rows="4" :value="$room->getTranslations('description')" />
                    <x-admin.select name="amenities[]" label="Amenities" :options="$amenities" :selected="$room->amenities ?? []" multiple placeholder="Add amenities" :hint="'Manage the list, names and icons in Accommodation → Amenities.'" span="md:col-span-6" />
                </x-admin.form-section>
                <x-admin.form-section title="Photos" description="The room photo is used on room cards and at the top of the room page; the gallery fills the photo section, in this order.">
                    <x-admin.image-upload name="cover_image" label="Room photo" :value="$room->cover_image" />
                    <x-admin.gallery-upload :rows="\App\Services\MediaService::editorRows($room)" />
                </x-admin.form-section>
            </div>

            <div role="tabpanel" id="tab-pricing" aria-labelledby="tab-pricing-tab" class="space-y-4" hidden>
                @if ($canPrice)
                    @php
                        $currency = $room->building?->priceCurrency() ?? 'EUR';
                        $ownPolicy = $room->childPolicy?->load('bands');
                        $hotelPolicy = $room->building?->childPolicy?->load('bands');
                    @endphp
                    <input type="hidden" name="base_price" value="{{ old('base_price', $room->base_price) }}" data-price-field="price_per_night" data-label="Price per night" @error('base_price') data-invalid @enderror>
                    @include('admin.partials.price-matrix', ['commission' => false])
                    <div class="grid items-start gap-4 xl:grid-cols-2">
                        @include('admin.partials.child-policy', ['policy' => $ownPolicy ?? $hotelPolicy, 'inherited' => true, 'toggle' => ['Own children prices for this room', 'Off: the prices of '.($room->building?->name ?? 'its accommodation').' apply', $ownPolicy !== null]])
                        <section class="card p-4 sm:p-6">
                            <x-admin.section-head icon="overview" title="Stay rules" text="How this room is sold." />
                            <div class="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
                                <div class="sm:col-span-2">
                                    <x-admin.segmented name="pricing_mode" :selected="$room->pricing_mode ?? RoomPricingMode::PerRoom" :options="[
                                        'per_room' => ['Per room', 'One price per night for the room'],
                                        'per_person' => ['Per person', 'A price per guest per night'],
                                    ]" />
                                </div>
                                <x-admin.input name="min_nights" label="Minimum nights" type="number" min="1" :value="$room->min_nights" span="" />
                                <x-admin.input name="max_nights" label="Maximum nights" type="number" min="1" :value="$room->max_nights" placeholder="No limit" span="" />
                            </div>
                        </section>
                    </div>
                    <x-admin.form-section title="Extra beds and cots" description="Charged per night and per bed or cot, added to the stay quote (SRS 6.2, 7.3). Each extra bed adds one guest to the room's maximum total; cots do not change the capacity. 0 = not available.">
                        <x-admin.input name="max_extra_beds" label="Max extra beds" type="number" min="0" max="5" :value="$room->max_extra_beds ?? 0" span="md:col-span-2" />
                        <x-admin.money name="extra_bed_price" label="Extra bed per night" :currency="$room->building?->priceCurrency() ?? 'EUR'" :value="$room->extra_bed_price" span="md:col-span-2" />
                        <span class="hidden md:col-span-2 md:block"></span>
                        <x-admin.input name="max_cots" label="Max cots" type="number" min="0" max="5" :value="$room->max_cots ?? 0" span="md:col-span-2" />
                        <x-admin.money name="cot_price" label="Cot per night" :currency="$room->building?->priceCurrency() ?? 'EUR'" :value="$room->cot_price" span="md:col-span-2" />
                    </x-admin.form-section>
                    <x-admin.form-section title="Meal plans" description="Plans guests can choose for this room. The included plan is part of the room price; the others add their supplement per guest per night to the stay. Manage the list in Accommodation → Meal plans.">
                        @php $defaultPlan = old('meal_plan_default', collect($mealPlans)->firstWhere('is_default', true)['plan']->id ?? null); @endphp
                        <div class="md:col-span-6">
                            @if ($mealPlans === [])
                                <p class="text-sm text-ink-500">No meal plans yet. <a href="{{ route('admin.meal-plans.index', ['new' => 1]) }}" class="btn-link">Add them in Accommodation → Meal plans</a>.</p>
                            @else
                                <div class="overflow-x-auto">
                                    <table class="admin-table" data-testid="room-meal-plans">
                                        <thead><tr><th scope="col">Offered</th><th scope="col">Meal plan</th><th scope="col">Included in the room price</th><th scope="col">Adult supplement / night</th><th scope="col">Child supplement / night</th></tr></thead>
                                        <tbody>
                                            @foreach ($mealPlans as $row)
                                                @php
                                                    $id = $row['plan']->id;
                                                    $offered = (bool) old("meal_plans.$id.offered", $row['offered']);
                                                    $adult = old("meal_plans.$id.adult_price", $row['adult_price']);
                                                    $child = old("meal_plans.$id.child_price", $row['child_price']);
                                                @endphp
                                                <tr>
                                                    <td>
                                                        <input type="hidden" name="meal_plans[{{ $id }}][offered]" value="0">
                                                        <input type="checkbox" name="meal_plans[{{ $id }}][offered]" value="1" class="size-4 rounded border-ink-300 accent-primary-700" @checked($offered) aria-label="Offer {{ $row['plan']->name }}">
                                                    </td>
                                                    <td><span class="font-medium">{{ $row['plan']->name }}</span> <span class="text-xs text-ink-500">· {{ $row['plan']->code }}</span>@if ($row['plan']->description)<div class="text-xs text-ink-500">{{ $row['plan']->description }}</div>@endif</td>
                                                    <td><label class="inline-flex items-center gap-2 text-sm"><input type="radio" name="meal_plan_default" value="{{ $id }}" class="size-4 accent-primary-700" @checked((int) $defaultPlan === $id)> Included</label></td>
                                                    <td class="w-44"><div class="relative"><span class="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-ink-500">€</span><input type="number" step="0.01" min="0" inputmode="decimal" name="meal_plans[{{ $id }}][adult_price]" value="{{ is_null($adult) ? '' : number_format((float) $adult, 2, '.', '') }}" class="form-control pl-7" aria-label="{{ $row['plan']->name }}: adult supplement per night"></div></td>
                                                    <td class="w-44"><div class="relative"><span class="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-ink-500">€</span><input type="number" step="0.01" min="0" inputmode="decimal" name="meal_plans[{{ $id }}][child_price]" value="{{ is_null($child) ? '' : number_format((float) $child, 2, '.', '') }}" class="form-control pl-7" aria-label="{{ $row['plan']->name }}: child supplement per night"></div></td>
                                                </tr>
                                            @endforeach
                                        </tbody>
                                    </table>
                                </div>
                                @error('meal_plan_default')<p class="form-error">{{ $message }}</p>@enderror
                                <p class="mt-3 flex items-start gap-2 rounded-lg bg-sand-50 p-3 text-sm text-ink-700">
                                    <x-admin.icon name="info" size="16" class="mt-0.5 shrink-0 text-primary-700" />
                                    The included plan’s supplements are ignored. Example: 2 adults + 1 child for 3 nights on a plan at €15 / €8 adds (2 × €15 + 1 × €8) × 3 = €114. Child supplement 0 = children eat free.
                                </p>
                            @endif
                        </div>
                    </x-admin.form-section>
                @else
                    <x-admin.form-section title="Stay rules" description="Prices are managed by agents and super admins.">
                        <x-admin.input name="min_nights" label="Minimum nights" type="number" min="1" :value="$room->min_nights" span="md:col-span-2" />
                        <x-admin.input name="max_nights" label="Maximum nights" type="number" min="1" :value="$room->max_nights" span="md:col-span-2" />
                    </x-admin.form-section>
                @endif
            </div>
        </form>

        @if ($room->exists)
            <div role="tabpanel" id="tab-ical" aria-labelledby="tab-ical-tab" class="space-y-4" hidden>
                <x-admin.card title="Export (iCal)">
                    <p class="mb-3 text-sm text-ink-700">Paste this link in Booking.com, Airbnb or any channel manager: it lists the nights booked, held or closed here (nights imported from other calendars are not sent back). Keep it private.</p>
                    <div class="flex flex-col gap-2 sm:flex-row">
                        <input type="text" readonly value="{{ $icalUrl }}" id="ical-export-url" class="form-control flex-1 font-mono text-xs" aria-label="iCal export link">
                        <button type="button" class="btn-ghost" data-copy="#ical-export-url">Copy</button>
                        <form method="POST" action="{{ route('admin.rooms.ical.regenerate', $room) }}" data-confirm="The current link stops working. Create a new one?">
                            @csrf
                            <button type="submit" class="btn-ghost w-full">New link</button>
                        </form>
                    </div>
                </x-admin.card>

                <x-admin.card title="Import external calendars">
                    <p class="mb-3 text-sm text-ink-700">Every event of these calendars closes the room's nights. They are synced every 30 minutes; nights that disappear from a calendar are freed. Nights already booked, held or closed by hand are never changed.</p>
                    @if ($icalFeeds->isEmpty())
                        <p class="mb-4 text-sm text-ink-500">No external calendar yet.</p>
                    @else
                        <div class="mb-4 overflow-x-auto">
                            <table class="admin-table">
                                <thead><tr><th scope="col">Name</th><th scope="col">Last sync</th><th scope="col">Nights</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead>
                                <tbody>
                                    @foreach ($icalFeeds as $feed)
                                        <tr>
                                            <td><span class="font-medium">{{ $feed->name }}</span><div class="max-w-md truncate text-xs text-ink-500" title="{{ $feed->url }}">{{ $feed->url }}</div></td>
                                            <td class="text-sm">{{ $feed->last_synced_at?->diffForHumans() ?? 'Never' }}@if ($feed->last_error)<div class="text-xs text-error">{{ $feed->last_error }}</div>@endif</td>
                                            <td class="tabular-nums">{{ $feed->last_nights }}</td>
                                            <td class="whitespace-nowrap text-right">
                                                <form method="POST" action="{{ route('admin.rooms.ical.sync', [$room, $feed]) }}" class="inline">@csrf<button type="submit" class="btn-link">Sync now</button></form>
                                                <form method="POST" action="{{ route('admin.rooms.ical.destroy', [$room, $feed]) }}" class="ml-3 inline" data-confirm="Remove “{{ $feed->name }}” and free the nights it closed?">@csrf @method('DELETE')<button type="submit" class="btn-link text-error">Remove</button></form>
                                            </td>
                                        </tr>
                                    @endforeach
                                </tbody>
                            </table>
                        </div>
                    @endif
                    <form method="POST" action="{{ route('admin.rooms.ical.store', $room) }}" class="grid grid-cols-1 gap-4 md:grid-cols-6" novalidate>
                        @csrf
                        <x-admin.input name="name" label="Name" placeholder="Booking.com" span="md:col-span-2" required />
                        <x-admin.input name="url" label="Calendar URL (.ics)" type="url" placeholder="https://…" span="md:col-span-4" required />
                        <div class="md:col-span-6"><button type="submit" class="btn-primary">Add and sync</button></div>
                    </form>
                </x-admin.card>
            </div>
        @endif
    </div>
</x-admin.layout>
