@php($err = fn (string $key) => $errors->first("route_stops.{$index}.{$key}"))
<div data-repeater-row class="grid grid-cols-2 items-end gap-3 border-b border-ink-100 py-3 md:grid-cols-[24px_130px_minmax(0,1.3fr)_minmax(0,1.3fr)_110px_110px_40px]">
    <button type="button" data-drag-handle class="hidden cursor-grab pb-3 text-ink-300 hover:text-ink-700 md:block" aria-label="Drag to reorder stop"><x-admin.icon name="grip" size="16" /></button>
    <div>
        <label class="form-label text-xs" for="stop-{{ $index }}-kind">Type</label>
        <select id="stop-{{ $index }}-kind" name="route_stops[{{ $index }}][kind]" class="form-control">
            @foreach (['pickup' => 'Pick-up / meeting', 'stop' => 'Stop / visit', 'dropoff' => 'Drop-off'] as $value => $label)
                <option value="{{ $value }}" @selected(($row['kind'] ?? 'stop') === $value)>{{ $label }}</option>
            @endforeach
        </select>
    </div>
    <div>
        <label class="form-label text-xs" for="stop-{{ $index }}-en">Place (EN)</label>
        <input id="stop-{{ $index }}-en" type="text" name="route_stops[{{ $index }}][name][en]" value="{{ $row['name']['en'] ?? '' }}" placeholder="e.g. Naama Bay, hotel lobby" @class(['form-control', 'is-invalid' => $err('name.en')])>
    </div>
    <div>
        <label class="form-label text-xs" for="stop-{{ $index }}-it">Luogo (IT)</label>
        <input id="stop-{{ $index }}-it" type="text" name="route_stops[{{ $index }}][name][it]" value="{{ $row['name']['it'] ?? '' }}" class="form-control">
    </div>
    <div>
        <label class="form-label text-xs" for="stop-{{ $index }}-lat">Latitude</label>
        <input id="stop-{{ $index }}-lat" type="number" step="0.0000001" name="route_stops[{{ $index }}][lat]" value="{{ $row['lat'] ?? '' }}" @class(['form-control', 'is-invalid' => $err('lat')])>
    </div>
    <div>
        <label class="form-label text-xs" for="stop-{{ $index }}-lng">Longitude</label>
        <input id="stop-{{ $index }}-lng" type="number" step="0.0000001" name="route_stops[{{ $index }}][lng]" value="{{ $row['lng'] ?? '' }}" @class(['form-control', 'is-invalid' => $err('lng')])>
    </div>
    <button type="button" data-repeater-remove class="rounded-control p-2 text-ink-500 hover:bg-error/10 hover:text-error" aria-label="Remove stop"><x-admin.icon name="trash" size="18" /></button>
    @foreach (['name.en', 'lat', 'lng'] as $field)
        @if ($err($field))<p class="form-error col-span-full">{{ $err($field) }}</p>@endif
    @endforeach
</div>
