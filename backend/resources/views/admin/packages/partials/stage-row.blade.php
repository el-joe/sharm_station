@php($err = fn (string $key) => $errors->first("stages.{$stageIndex}.{$key}"))
<div data-repeater-row class="rounded-card border border-ink-100 bg-sand-50/60 p-4">
    <div class="flex items-center gap-3">
        <button type="button" data-drag-handle class="cursor-grab text-ink-300 hover:text-ink-700" aria-label="Drag to reorder stage"><x-admin.icon name="grip" size="18" /></button>
        <span class="chip border-primary-100 bg-primary-100 text-primary-700">Stage <span data-row-number>{{ is_numeric($stageIndex) ? $stageIndex + 1 : '' }}</span></span>
        <button type="button" data-repeater-remove class="ml-auto rounded-control p-2 text-ink-500 hover:bg-error/10 hover:text-error" aria-label="Remove stage"><x-admin.icon name="trash" size="18" /></button>
    </div>
    <div class="mt-3 grid grid-cols-2 gap-3 md:grid-cols-12">
        <div class="col-span-2 md:col-span-6">
            <label class="form-label text-xs" for="stage-{{ $stageIndex }}-destination">Destination</label>
            <select id="stage-{{ $stageIndex }}-destination" name="stages[{{ $stageIndex }}][destination_id]" data-s2 data-placeholder="Choose" @class(['form-control', 'is-invalid' => $err('destination_id')])>
                <option value=""></option>
                @foreach ($destinations as $id => $name)
                    <option value="{{ $id }}" @selected((string) ($stage['destination_id'] ?? '') === (string) $id)>{{ $name }}</option>
                @endforeach
            </select>
            @if ($err('destination_id'))<p class="form-error">{{ $err('destination_id') }}</p>@endif
        </div>
        <div class="md:col-span-3">
            <label class="form-label text-xs">Days</label>
            <input type="number" min="1" name="stages[{{ $stageIndex }}][days]" value="{{ $stage['days'] ?? 1 }}" @class(['form-control', 'is-invalid' => $err('days')])>
        </div>
        <div class="md:col-span-3">
            <label class="form-label text-xs">Nights</label>
            <input type="number" min="0" name="stages[{{ $stageIndex }}][nights]" value="{{ $stage['nights'] ?? 0 }}" class="form-control">
        </div>
    </div>

    <div class="mt-4">
        <label class="form-label text-xs" for="stage-{{ $stageIndex }}-rooms">Accommodation for this stage — hotel rooms the customer can choose</label>
        <select id="stage-{{ $stageIndex }}-rooms" name="stages[{{ $stageIndex }}][room_ids][]" multiple data-s2 data-placeholder="Choose rooms from accommodation" @class(['form-control', 'is-invalid' => $err('room_ids')])>
            @foreach ($hotelRooms as $hotel => $rooms)
                <optgroup label="{{ $hotel }}">
                    @foreach ($rooms as $roomId => $roomName)
                        <option value="{{ $roomId }}" @selected(in_array((string) $roomId, array_map('strval', $stage['room_ids'] ?? []), true))>{{ $roomName }}</option>
                    @endforeach
                </optgroup>
            @endforeach
        </select>
        @if ($err('room_ids'))<p class="form-error">{{ $err('room_ids') }}</p>@endif
        @foreach (array_keys($stage['room_ids'] ?? []) as $roomIndex)
            @if ($err("room_ids.{$roomIndex}"))<p class="form-error">{{ $err("room_ids.{$roomIndex}") }}</p>@endif
        @endforeach
        <p class="form-hint">Add or edit hotels in Accommodation → Buildings and their rooms in Accommodation → Rooms; only published hotels of this stage's destination are listed. Price, capacity, child policy and availability come from the accommodation; the customer picks the hotel and the number of rooms, paid on top of the package price.</p>
    </div>

    <div class="mt-4" data-repeater data-placeholder="__TRIP__">
        <p class="text-xs font-semibold tracking-wide text-ink-500 uppercase">Trips on the days of this stage</p>
        <div data-repeater-list class="mt-2 space-y-2">
            @foreach (array_values($stage['trips'] ?? []) as $tripIndex => $trip)
                @include('admin.packages.partials.stage-trip-row', ['stageIndex' => $stageIndex, 'tripIndex' => (string) $tripIndex, 'trip' => $trip])
            @endforeach
        </div>
        <p data-repeater-empty class="py-2 text-sm text-ink-500" @if (! empty($stage['trips'])) hidden @endif>No trips on this stage (free days).</p>
        <template data-repeater-template>
            @include('admin.packages.partials.stage-trip-row', ['stageIndex' => $stageIndex, 'tripIndex' => '__TRIP__', 'trip' => []])
        </template>
        <button type="button" data-repeater-add class="btn-link mt-2"><x-admin.icon name="plus" size="16" /> Add trip to a day</button>
    </div>
</div>
