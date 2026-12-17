{{-- Price check (trips, packages): the real quote of what is on screen, before saving. @param string $checkUrl, array $matrix, bool $units --}}
<section id="price-check" data-price-check="{{ $checkUrl }}" class="rounded-card bg-brand-navy-900 p-4 text-white sm:p-6">
    <div class="flex items-start gap-3">
        <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-gold-500 text-brand-navy-900"><x-admin.icon name="calculator" size="20" /></span>
        <div><h2 class="text-lg font-semibold" style="font-family: var(--font-sans)">Price check</h2><p class="text-sm text-white/70">Uses what is on screen, before you save.</p></div>
    </div>
    <div class="price-check-fields mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div><label for="check-who">Nationality</label><select id="check-who" data-check="nationality_group_id" class="form-control">@foreach ($matrix['groups'] as $group)<option value="{{ $group->id }}" @selected($group->is_default)>{{ $group->name }}</option>@endforeach</select></div>
        <div><label for="check-date">Travel date</label><input id="check-date" type="text" data-datepicker data-check="travel_date" value="{{ now()->addWeeks(2)->toDateString() }}" class="form-control"></div>
        <div><label for="check-type">Booking</label><select id="check-type" data-check="booking_type" class="form-control"><option value="private">Private</option><option value="group">Group</option></select></div>
        <div><label for="check-adults">Adults</label><input id="check-adults" type="number" min="1" max="99" value="2" data-check="adults" class="form-control"></div>
        <div><label for="check-ages">Children's ages</label><input id="check-ages" type="text" inputmode="numeric" placeholder="4, 8" data-check="child_ages" class="form-control"></div>
        @if ($units ?? false)
            <div data-check-units hidden><label for="check-unit">Unit</label><select id="check-unit" data-check="unit" class="form-control"></select></div>
            <div data-check-units hidden><label for="check-units">Units</label><input id="check-units" type="number" min="1" value="1" data-check="units" class="form-control"></div>
        @endif
    </div>
    <button type="button" data-check-run class="btn-cta mt-4 w-full sm:w-auto">Calculate</button>
    <div data-check-result class="mt-4" aria-live="polite"></div>
</section>
