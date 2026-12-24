@php($err = fn (string $key) => $errors->first("bands.{$index}.{$key}"))
<div data-repeater-row data-band class="flex flex-wrap items-center gap-1.5 text-sm text-ink-700">
    <span data-band-dot class="size-3 shrink-0 rounded-full bg-ink-300" aria-hidden="true"></span>
    <input type="number" min="0" max="17" name="bands[{{ $index }}][min_age]" data-band-min value="{{ $row['min_age'] ?? '' }}" aria-label="From age" @class(['form-control w-14! px-2 text-center', 'is-invalid' => $err('min_age')])>
    <span>to</span>
    <input type="number" min="0" max="17.99" step="0.01" name="bands[{{ $index }}][max_age]" data-band-max value="{{ is_numeric($row['max_age'] ?? null) ? floor((float) $row['max_age']).'.99' : '' }}" title="Up to the day before the next birthday" aria-label="To age (up to the day before the next birthday)" @class(['form-control w-20! px-2 text-center', 'is-invalid' => $err('max_age')])>
    <select name="bands[{{ $index }}][discount_type]" data-band-type aria-label="Child pays" class="form-control w-auto! min-w-32 flex-1">
        @foreach (['free' => 'Free', 'percent' => '% off adult', 'fixed_price' => 'Fixed price', 'fixed_amount' => 'Amount off adult'] as $value => $label)
            <option value="{{ $value }}" @selected(($row['discount_type'] ?? 'percent') === $value)>{{ $label }}</option>
        @endforeach
    </select>
    <span class="relative" data-band-value-box>
        <input type="number" step="0.01" min="0" name="bands[{{ $index }}][discount_value]" data-band-value value="{{ isset($row['discount_value']) ? (float) $row['discount_value'] : '' }}" aria-label="Price or discount" @class(['form-control w-20! pr-7', 'is-invalid' => $err('discount_value')])>
        <span data-band-unit class="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-500"></span>
    </span>
    <select name="bands[{{ $index }}][child_position]" data-band-position aria-label="Which child" class="form-control w-auto!">
        @foreach (['' => 'Every child', '1' => '1st child', '2' => '2nd child', '3' => '3rd child', '4' => '4th child'] as $value => $label)
            <option value="{{ $value }}" @selected((string) ($row['child_position'] ?? '') === (string) $value)>{{ $label }}</option>
        @endforeach
    </select>
    <button type="button" data-repeater-remove class="rounded-control p-2 text-ink-500 hover:bg-error/10 hover:text-error" aria-label="Remove age range"><x-admin.icon name="trash" size="18" /></button>
    @foreach (['min_age', 'max_age', 'discount_value'] as $field)
        @if ($err($field))<p class="form-error w-full">{{ $err($field) }}</p>@endif
    @endforeach
</div>
