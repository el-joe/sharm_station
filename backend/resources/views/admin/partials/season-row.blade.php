@php
    $err = fn (string $key) => $errors->first("seasons.{$index}.{$key}");
    $name = fn (string $key): string => "seasons[{$index}][".str_replace('.', '][', $key).']';
    $overlap = str_contains((string) $err('starts_on'), 'overlaps');
    // More than four price columns do not fit one table row: prices move to a second line with their own labels.
    $wide = count($columns) > 4;
@endphp
{{-- One season = one row of the Figma "Seasons" table on desktop (labels become the header row), a card on mobile. --}}
<div data-repeater-row @class(['season-row relative rounded-card border p-3 lg:rounded-none lg:border-0 lg:border-t lg:px-4 lg:py-3', 'border-error/40 bg-error/5 lg:border-error/20' => $overlap, 'border-ink-100 bg-white' => ! $overlap])
     style="--season-price-cols: {{ count($columns) }}">
    @if (! empty($row['id']))<input type="hidden" name="{{ $name('id') }}" value="{{ $row['id'] }}">@endif
    <div @class(['season-grid grid grid-cols-2 items-start gap-3', 'is-wide' => $wide])>
        <div class="col-span-2 lg:col-span-1">
            <label class="form-label text-xs lg:sr-only" for="s-{{ $index }}-name">Season name</label>
            <input id="s-{{ $index }}-name" type="text" name="{{ $name('name.en') }}" value="{{ $row['name']['en'] ?? '' }}" data-season-name placeholder="High season" @class(['form-control', 'is-invalid' => $err('name.en')])>
            <input type="text" name="{{ $name('name.it') }}" value="{{ $row['name']['it'] ?? '' }}" placeholder="Italiano (optional)" aria-label="Season name (Italiano)" class="form-control mt-1.5 min-h-8 text-xs">
            @if ($err('name.en'))<p class="form-error">{{ $err('name.en') }}</p>@endif
        </div>
        <div class="col-span-2 lg:col-span-1">
            <label class="form-label text-xs lg:sr-only" for="s-{{ $index }}-group">Nationality group</label>
            <select id="s-{{ $index }}-group" name="{{ $name('nationality_group_id') }}" data-season-group @class(['form-control', 'is-invalid' => $overlap || $err('nationality_group_id')])>
                <option value="">All groups</option>
                @foreach ($groupOptions as $groupId => $groupName)
                    <option value="{{ $groupId }}" @selected((string) ($row['nationality_group_id'] ?? '') === (string) $groupId)>{{ $groupName }}</option>
                @endforeach
            </select>
        </div>
        <div>
            <label class="form-label text-xs lg:sr-only" for="s-{{ $index }}-from">From</label>
            <input id="s-{{ $index }}-from" type="text" name="{{ $name('starts_on') }}" value="{{ $row['starts_on'] ?? '' }}" data-datepicker data-season-from placeholder="dd/mm/yyyy" @class(['form-control', 'is-invalid' => $err('starts_on')])>
        </div>
        <div>
            <label class="form-label text-xs lg:sr-only" for="s-{{ $index }}-to">To</label>
            <input id="s-{{ $index }}-to" type="text" name="{{ $name('ends_on') }}" value="{{ $row['ends_on'] ?? '' }}" data-datepicker data-season-to placeholder="dd/mm/yyyy" @class(['form-control', 'is-invalid' => $err('ends_on') || $overlap])>
        </div>
        <div class="season-prices col-span-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
        @foreach ($columns as $column)
            @php($value = data_get($row, $column['key']))
            <div>
                <label @class(['form-label text-xs', 'lg:sr-only' => ! $wide]) for="s-{{ $index }}-{{ $loop->index }}">{{ $column['label'] }}</label>
                <div class="relative">
                    <input id="s-{{ $index }}-{{ $loop->index }}" type="number" step="0.01" min="0" name="{{ $name($column['key']) }}"
                           value="{{ is_numeric($value) ? number_format((float) $value, 2, '.', '') : '' }}"
                           placeholder="Base"
                           @class(['form-control pr-7', 'is-invalid' => $err($column['key'])])>
                    <span class="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-ink-500">€</span>
                </div>
            </div>
        @endforeach
        </div>
        <div class="col-span-2 flex items-center gap-4 lg:col-span-1 lg:min-h-11">
            <label class="season-toggle flex cursor-pointer items-center gap-2 text-sm">
                <input type="hidden" name="{{ $name('recurring_yearly') }}" value="0">
                <input type="checkbox" name="{{ $name('recurring_yearly') }}" value="1" data-season-yearly class="switch-input" @checked($row['recurring_yearly'] ?? false)>
                <span class="lg:sr-only">Yearly</span>
            </label>
            <label class="season-toggle flex cursor-pointer items-center gap-2 text-sm">
                <input type="hidden" name="{{ $name('is_active') }}" value="0">
                <input type="checkbox" name="{{ $name('is_active') }}" value="1" data-season-active class="switch-input" @checked($row['is_active'] ?? true)>
                <span class="lg:sr-only">Active</span>
            </label>
        </div>
        <div class="col-span-2 flex items-center justify-end gap-1 lg:col-span-1 lg:min-h-11">
            @if ($saved)
                <button type="submit" form="copy-season-{{ $row['id'] }}" class="rounded-control p-2 text-ink-500 hover:bg-ink-100 hover:text-ink-900" title="Duplicate this season one year later" aria-label="Copy to next year"><x-admin.icon name="refresh" size="18" /></button>
            @endif
            <button type="button" data-repeater-remove class="rounded-control p-2 text-ink-500 hover:bg-error/10 hover:text-error" aria-label="Remove season"><x-admin.icon name="x" size="18" /></button>
        </div>
    </div>
</div>
