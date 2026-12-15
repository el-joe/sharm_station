@php($err = fn (string $key) => $errors->first("bands.{$index}.{$key}"))
<div data-repeater-row class="grid grid-cols-2 items-end gap-3 border-b border-ink-100 py-3 sm:grid-cols-[110px_80px_80px_minmax(0,1.6fr)_minmax(0,1fr)_40px]">
    <div>
        <label class="form-label text-xs" for="band-{{ $index }}-pos">For child</label>
        <select id="band-{{ $index }}-pos" name="bands[{{ $index }}][child_position]" class="form-control">
            @foreach (['' => 'Every child', '1' => '1st child', '2' => '2nd child', '3' => '3rd child', '4' => '4th child'] as $value => $label)
                <option value="{{ $value }}" @selected((string) ($row['child_position'] ?? '') === (string) $value)>{{ $label }}</option>
            @endforeach
        </select>
    </div>
    <div>
        <label class="form-label text-xs" for="band-{{ $index }}-min">From age</label>
        <input id="band-{{ $index }}-min" type="number" min="0" max="17" name="bands[{{ $index }}][min_age]" value="{{ $row['min_age'] ?? '' }}" @class(['form-control', 'is-invalid' => $err('min_age')])>
    </div>
    <div>
        <label class="form-label text-xs" for="band-{{ $index }}-max">To age</label>
        <input id="band-{{ $index }}-max" type="number" min="0" max="17" name="bands[{{ $index }}][max_age]" value="{{ $row['max_age'] ?? '' }}" @class(['form-control', 'is-invalid' => $err('max_age')])>
    </div>
    <div>
        <label class="form-label text-xs" for="band-{{ $index }}-type">Child pays</label>
        <select id="band-{{ $index }}-type" name="bands[{{ $index }}][discount_type]" class="form-control">
            @foreach ([
                'free' => 'Free',
                'fixed_price' => 'Fixed price per child',
                'percent' => '% off the adult price',
                'fixed_amount' => 'Amount off the adult price',
            ] as $value => $label)
                <option value="{{ $value }}" @selected(($row['discount_type'] ?? 'fixed_price') === $value)>{{ $label }}</option>
            @endforeach
        </select>
    </div>
    <div>
        <label class="form-label text-xs" for="band-{{ $index }}-value">Price / discount</label>
        <input id="band-{{ $index }}-value" type="number" step="0.01" min="0" name="bands[{{ $index }}][discount_value]" value="{{ $row['discount_value'] ?? '' }}" placeholder="{{ $currency === 'USD' ? '$' : '€' }} or %" @class(['form-control', 'is-invalid' => $err('discount_value')])>
    </div>
    <button type="button" data-repeater-remove class="rounded-control p-2 text-ink-500 hover:bg-error/10 hover:text-error" aria-label="Remove age range"><x-admin.icon name="trash" size="18" /></button>
    @foreach (['min_age', 'max_age', 'discount_value'] as $field)
        @if ($err($field))<p class="form-error col-span-full">{{ $err($field) }}</p>@endif
    @endforeach
</div>
