{{--
    Children card: who counts as a child and what each age pays (ChildPolicyRequest). Part of the product's form, or of
    the accommodation's own children form.
    @param \App\Models\ChildPolicy|null  $policy
    @param string                        $currency  product price currency (EUR/USD)
    @param array|null                    $toggle    [label, description, on] of the switch that turns the policy on
    @param bool                          $inherited show the fields read only while the switch is off (rooms)
--}}
@php
    $bandRows = old('bands') ?? ($policy?->bands->map(fn ($band) => [
        'child_position' => $band->child_position, 'min_age' => $band->min_age, 'max_age' => $band->max_age, 'discount_type' => $band->discount_type->value, 'discount_value' => $band->discount_value,
    ])->all() ?? []);
@endphp
<section class="card p-4 sm:p-6" data-child-policy id="children-policy">
    <x-admin.section-head icon="child" tone="green" title="Children" text="What each age pays, worked out from the adult price." />

    @if ($toggle ?? null)
        <div class="mt-5"><x-admin.switch name="own_child_policy" :label="$toggle[0]" :description="$toggle[1]" :checked="$toggle[2]" data-enables="#child-policy-fields" /></div>
    @endif

    <div @if (($toggle ?? null) && ! ($inherited ?? false)) data-show-when="[name=own_child_policy]=true" @endif>
        <fieldset id="child-policy-fields" class="mt-5 min-w-0 space-y-5 disabled:opacity-60">
            <legend class="sr-only">Children prices</legend>
            <div data-age-ruler aria-hidden="true"></div>

            <div data-repeater>
                <div data-repeater-list class="space-y-3">
                    @foreach ($bandRows as $index => $row)
                        @include('admin.partials.child-policy-band-row', ['index' => (string) $index, 'row' => $row, 'currency' => $currency])
                    @endforeach
                </div>
                <p data-repeater-empty class="text-sm text-ink-500" @if ($bandRows !== []) hidden @endif>No age ranges yet. Every child pays the child price, or the adult price when there is none.</p>
                @error('bands')<p class="form-error">{{ $message }}</p>@enderror
                <template data-repeater-template>
                    @include('admin.partials.child-policy-band-row', ['index' => '__INDEX__', 'row' => [], 'currency' => $currency])
                </template>
                <button type="button" data-repeater-add class="btn-link mt-3 min-h-9"><x-admin.icon name="plus" size="18" /> Add age range</button>
            </div>

            <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <x-admin.input name="adult_from_age" label="Adult from age" type="number" min="1" max="18" :value="$policy?->adult_from_age ?? 12" span="" />
                <x-admin.input name="min_child_age" label="Youngest allowed" type="number" min="0" max="17" :value="$policy?->min_child_age" placeholder="Any age" span="" />
                <x-admin.input name="max_discounted_children" label="Max at these prices" type="number" min="0" max="20" :value="$policy?->max_discounted_children" placeholder="No limit" span="" />
            </div>
            <x-admin.switch name="children_allowed" label="Children can come" :checked="$policy?->children_allowed ?? true" span="" />

            <details class="rounded-control border border-ink-100 px-4 py-3" @if (array_filter($policy?->getTranslations('notes') ?? [])) open @endif>
                <summary class="cursor-pointer text-sm font-semibold text-primary-700">Note for clients</summary>
                <div class="pt-3"><x-admin.translatable name="notes" label="Shown with the policy" type="textarea" :rows="2" :value="$policy?->getTranslations('notes') ?? []" /></div>
            </details>
        </fieldset>
    </div>
</section>
