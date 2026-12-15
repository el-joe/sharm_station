{{--
    Children policy editor (own form): who counts as a child and the price per child age range.
    Used by trips, Nile trips, packages, accommodations and rooms (ChildPolicyController).
    @param string                        $action        PUT endpoint
    @param \App\Models\ChildPolicy|null  $policy
    @param string                        $currency      product price currency (EUR/USD)
    @param string|null                   $fallbackNote  shown when the product has no policy of its own (rooms)
    @param string|null                   $removeAction  DELETE endpoint to drop an own policy (rooms)
--}}
@php
    $bandRows = old('bands') !== null ? array_values(old('bands')) : ($policy?->bands->map(fn ($band) => [
        'child_position' => $band->child_position, 'min_age' => $band->min_age, 'max_age' => $band->max_age, 'discount_type' => $band->discount_type->value, 'discount_value' => $band->discount_value,
    ])->all() ?? []);
    $notes = $policy?->getTranslations('notes') ?? [];
@endphp
<form method="POST" action="{{ $action }}" id="child-policy-form" class="space-y-4" novalidate>
    @csrf
    @method('PUT')

    @if (! $policy && ($fallbackNote ?? null))
        <x-admin.card><p class="text-sm text-ink-700">{{ $fallbackNote }}</p></x-admin.card>
    @endif

    <x-admin.form-section title="Who is a child" description="Children are priced by the age ranges below. From the &quot;adult from&quot; age they pay the adult price. Ages are worked out from each child's date of birth on the travel date.">
        <x-admin.switch name="children_allowed" label="Children allowed" :checked="$policy?->children_allowed ?? true" span="md:col-span-2" />
        <x-admin.input name="adult_from_age" label="Pays as adult from age" type="number" min="1" max="18" :value="$policy?->adult_from_age ?? 12" span="md:col-span-2" />
        <x-admin.input name="min_child_age" label="Minimum child age" type="number" min="0" max="17" :value="$policy?->min_child_age" hint="Leave empty for no minimum" span="md:col-span-1" />
        <x-admin.input name="max_discounted_children" label="Max children at child price" type="number" min="0" max="20" :value="$policy?->max_discounted_children" hint="Extra children pay the adult price. Empty = no limit" span="md:col-span-1" />
    </x-admin.form-section>

    <x-admin.card title="Price per age range" subtitle="Example: 0–3 free, 4–8 fixed price 20, 9–11 50% off. Hotel contracts: 1st child 0–11 free, 2nd child 6–11 50% off (children are numbered from the oldest). Ages without a range pay the product's child price.">
        <div data-repeater>
            <div data-repeater-list>
                @foreach ($bandRows as $index => $row)
                    @include('admin.partials.child-policy-band-row', ['index' => (string) $index, 'row' => $row, 'currency' => $currency])
                @endforeach
            </div>
            <p data-repeater-empty class="py-4 text-sm text-ink-500" @if ($bandRows !== []) hidden @endif>No age ranges: every child pays the child price.</p>
            @error('bands')<p class="form-error">{{ $message }}</p>@enderror
            <template data-repeater-template>
                @include('admin.partials.child-policy-band-row', ['index' => '__INDEX__', 'row' => [], 'currency' => $currency])
            </template>
            <button type="button" data-repeater-add class="btn-primary mt-4"><x-admin.icon name="plus" size="18" /> Add age range</button>
        </div>
    </x-admin.card>

    <x-admin.form-section title="Notes for clients" description="Optional, shown with the policy (e.g. &quot;Cots on request&quot;).">
        <x-admin.translatable name="notes" label="Notes" type="textarea" :rows="2" :value="$notes" />
    </x-admin.form-section>

    <div class="flex flex-wrap justify-end gap-2">
        @if ($policy && ($removeAction ?? null))
            <button type="submit" form="child-policy-remove-form" class="btn-ghost">Use the accommodation's policy</button>
        @endif
        <button type="submit" class="btn-primary">Save children policy</button>
    </div>
</form>
@if ($policy && ($removeAction ?? null))
    <form method="POST" action="{{ $removeAction }}" id="child-policy-remove-form" data-confirm="Remove this room's own children policy?">@csrf @method('DELETE')</form>
@endif
