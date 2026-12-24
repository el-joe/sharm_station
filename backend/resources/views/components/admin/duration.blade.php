{{-- A period stored in hours, typed in the unit that suits it (ConvertsDurations turns it back into hours). --}}
@props([
    'name',
    'label',
    'value' => null,
    'units' => ['Hours' => 1, 'Days' => 24],
    'hint' => null,
    'placeholder' => null,
    'span' => 'md:col-span-2',
])
@php
    $id = 'f-'.$name;
    $hours = old($name, $value);
    $error = $errors->first($name);
    // Shown in the largest unit that gives a whole number: 48 hours reads "2 days".
    $factor = collect($units)->sortDesc()->first(fn (int $unit): bool => is_numeric($hours) && $hours > 0 && $hours % $unit === 0) ?? 1;
@endphp
<div data-field @class([$span])>
    <label for="{{ $id }}" class="form-label">{{ $label }}</label>
    <div class="flex gap-2">
        <input id="{{ $id }}" name="{{ $name }}" type="number" min="0" step="1" @if (is_numeric($hours)) value="{{ $hours / $factor }}" @endif
               @if ($placeholder) placeholder="{{ $placeholder }}" @endif
               @if ($error) aria-invalid="true" aria-describedby="{{ $id }}-error" @elseif ($hint) aria-describedby="{{ $id }}-hint" @endif
               @class(['form-control min-w-0 flex-1', 'is-invalid' => $error])>
        <select name="{{ $name }}_unit" aria-label="{{ $label }}: unit" class="form-control w-auto!">
            @foreach ($units as $unit => $unitHours)
                <option value="{{ $unitHours }}" @selected($unitHours === $factor)>{{ $unit }}</option>
            @endforeach
        </select>
    </div>
    @if ($error)
        <p id="{{ $id }}-error" class="form-error">{{ $error }}</p>
    @elseif ($hint)
        <p id="{{ $id }}-hint" class="form-hint">{{ $hint }}</p>
    @endif
</div>
