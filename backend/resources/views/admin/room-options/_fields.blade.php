{{-- Optional room fields (SRS 7.1). @param RoomOption $option, Trip $owner, array|null $matrix (editing: the price is set in the Prices card) --}}
@php
    use App\Enums\RoomOptionUnitType;
    use App\Enums\RoomPricePeriod;
    use App\Enums\RoomPricingMode;
@endphp
<x-admin.form-section title="Room">
    <x-admin.translatable name="name" label="Name" :value="$option->getTranslations('name')" required-locale="en" span="md:col-span-4" />
    <x-admin.select name="unit_type" label="Unit type" :options="RoomOptionUnitType::options()" :selected="$option->unit_type" :select2="false" span="md:col-span-1" />
    <x-admin.select name="stars" label="Stars" :options="[1 => '1 ★', 2 => '2 ★', 3 => '3 ★', 4 => '4 ★', 5 => '5 ★']" :selected="$option->stars" placeholder="None" :select2="false" span="md:col-span-1" />
</x-admin.form-section>
<x-admin.form-section title="Price" description="How this room is charged. Partners get the trip's commission.">
    <x-admin.select name="pricing_mode" label="Priced" :options="RoomPricingMode::options()" :selected="$option->pricing_mode" :select2="false" span="md:col-span-2" />
    <x-admin.select name="price_period" label="Period" :options="RoomPricePeriod::options()" :selected="$option->price_period" :select2="false" span="md:col-span-2" />
    @if (! isset($matrix))
        <x-admin.money name="price" label="Price" :currency="$owner->priceCurrency()" :value="$option->price" hint="Set nationalities and seasons after saving" span="md:col-span-2" />
    @endif
</x-admin.form-section>
@isset($matrix)
    <input type="hidden" name="price" value="{{ old('price', $option->price) }}" data-price-field="price" data-label="Price" @error('price') data-invalid @enderror>
    @include('admin.partials.price-matrix', ['currency' => $owner->priceCurrency()])
@endisset
<x-admin.form-section title="Capacity">
    <x-admin.input name="max_adults" label="Max adults" type="number" min="1" :value="$option->max_adults" span="md:col-span-1" />
    <x-admin.input name="max_children" label="Max children" type="number" min="0" :value="$option->max_children" span="md:col-span-1" />
    <x-admin.input name="max_total" label="Max total" type="number" min="1" :value="$option->max_total" span="md:col-span-1" />
    <x-admin.input name="max_quantity" label="Max per booking" type="number" min="1" :value="$option->max_quantity" span="md:col-span-1" />
    <x-admin.input name="sort" label="Sort" type="number" min="0" :value="$option->sort ?? 0" span="md:col-span-1" />
    <x-admin.switch name="is_active" label="Active" :checked="(bool) $option->is_active" span="md:col-span-1" />
</x-admin.form-section>
