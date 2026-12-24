{{-- Photo gallery editor: drag to reorder, alt text per language, remove, add several files. $rows from MediaService::editorRows(). --}}
@props(['rows' => [], 'label' => 'Gallery', 'span' => 'md:col-span-6'])
@php
    $error = $errors->first('gallery_files') ?: $errors->first('gallery_files.*');
@endphp
<div @class([$span])>
    <p class="form-label">{{ $label }}</p>
    <input type="hidden" name="gallery_present" value="1">
    {{-- Outside the rows: a removed row is deleted because its key stays here, photos this page never showed are kept. --}}
    @foreach ($rows as $row)<input type="hidden" name="gallery_known[]" value="{{ $row['key'] }}">@endforeach
    <div data-repeater data-sortable>
        <ul data-repeater-list class="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            @foreach ($rows as $row)
                <li data-repeater-row class="rounded-control border border-ink-100 bg-white p-2">
                    <input type="hidden" name="gallery[{{ $row['key'] }}][key]" value="{{ $row['key'] }}">
                    <div class="relative">
                        @if ($row['url'])
                            <img src="{{ $row['url'] }}" alt="" class="aspect-[4/3] w-full rounded-image object-cover">
                        @else
                            <div class="flex aspect-[4/3] w-full items-center justify-center rounded-image bg-ink-100 text-xs text-ink-500">Placeholder</div>
                        @endif
                        <span class="absolute top-2 left-2 rounded-pill bg-white/90 px-2 py-0.5 text-xs font-semibold text-ink-900" data-row-number>{{ $loop->iteration }}</span>
                        <button type="button" data-drag-handle class="absolute top-2 right-2 cursor-grab rounded-pill bg-white/90 p-1 text-ink-700" aria-label="Drag to reorder"><x-admin.icon name="grip" size="16" /></button>
                    </div>
                    <div class="mt-2 grid grid-cols-2 gap-2">
                        <input type="text" name="gallery[{{ $row['key'] }}][alt][en]" value="{{ $row['alt']['en'] ?? '' }}" maxlength="160" lang="en" placeholder="Alt text (EN)" aria-label="Photo {{ $loop->iteration }} alt text (English)" class="form-control">
                        <input type="text" name="gallery[{{ $row['key'] }}][alt][it]" value="{{ $row['alt']['it'] ?? '' }}" maxlength="160" lang="it" placeholder="Alt text (IT)" aria-label="Photo {{ $loop->iteration }} alt text (Italiano)" class="form-control">
                    </div>
                    <button type="button" data-repeater-remove class="btn-link mt-1 text-sm text-error">Remove photo</button>
                </li>
            @endforeach
        </ul>
        <p data-repeater-empty class="mb-2 text-sm text-ink-500" @if ($rows !== []) hidden @endif>No gallery photos yet.</p>
    </div>
    <input id="f-gallery-files" name="gallery_files[]" type="file" multiple accept="image/jpeg,image/png,image/webp"
           @if ($error) aria-invalid="true" aria-describedby="f-gallery-files-error" @else aria-describedby="f-gallery-files-hint" @endif
           @class(['form-control', 'is-invalid' => $error])>
    {{-- Photos chosen above, before the save: preview and alt text per language (gallery.js). --}}
    <ul data-gallery-new="f-gallery-files" class="mt-3 grid grid-cols-1 gap-3 empty:hidden sm:grid-cols-2 lg:grid-cols-3"></ul>
    <template>
        <li class="rounded-control border border-dashed border-primary-500 bg-white p-2">
            <div class="relative">
                <img src="" alt="" class="aspect-[4/3] w-full rounded-image object-cover">
                <span class="absolute top-2 left-2 rounded-pill bg-primary-700 px-2 py-0.5 text-xs font-semibold text-white">New</span>
            </div>
            <div class="mt-2 grid grid-cols-2 gap-2">
                <input type="text" name="gallery_new[__INDEX__][alt][en]" maxlength="160" lang="en" placeholder="Alt text (EN)" aria-label="New photo alt text (English)" class="form-control">
                <input type="text" name="gallery_new[__INDEX__][alt][it]" maxlength="160" lang="it" placeholder="Alt text (IT)" aria-label="New photo alt text (Italiano)" class="form-control">
            </div>
        </li>
    </template>
    @if ($error)
        <p id="f-gallery-files-error" class="form-error">{{ $error }}</p>
    @else
        <p id="f-gallery-files-hint" class="form-hint">Drag photos to change their order. Add photos by selecting several files at once and write their alt text below: JPG, PNG or WebP, max 5 MB each, up to 20 per save. Changes apply when you save.</p>
    @endif
</div>
