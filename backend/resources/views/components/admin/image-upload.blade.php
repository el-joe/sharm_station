@props([
    'name',
    'label' => 'Image',
    'value' => null,
    'hint' => 'JPG, PNG or WebP, max 5 MB.',
    'span' => 'md:col-span-6',
])
@php
    $id = 'f-'.$name.'-file';
    $preview = \App\Services\MediaService::previewUrl($value);
    $error = $errors->first($name.'_file');
@endphp
<div data-field @class([$span])>
    <label for="{{ $id }}" class="form-label">{{ $label }}</label>
    <div class="flex flex-wrap items-start gap-4">
        @if ($preview)
            <img src="{{ $preview }}" alt="" class="h-24 w-40 rounded-image border border-ink-100 object-cover">
        @endif
        <div class="min-w-64 flex-1">
            <input id="{{ $id }}" name="{{ $name }}_file" type="file" accept="image/jpeg,image/png,image/webp"
                   @if ($error) aria-invalid="true" aria-describedby="{{ $id }}-error" @else aria-describedby="{{ $id }}-hint" @endif
                   @class(['form-control', 'is-invalid' => $error])>
            @if ($error)
                <p id="{{ $id }}-error" class="form-error">{{ $error }}</p>
            @else
                <p id="{{ $id }}-hint" class="form-hint">{{ $hint }}{{ $value ? ' Uploading a file replaces the current image.' : '' }}</p>
            @endif
            @if ($value)
                <label class="mt-2 inline-flex items-center gap-2 text-sm"><input type="checkbox" name="remove_{{ $name }}" value="1"> Remove this image</label>
            @endif
        </div>
    </div>
</div>
