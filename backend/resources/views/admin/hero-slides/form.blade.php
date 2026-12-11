@php($title = $slide->exists ? ($slide->translate('alt', 'en') ?: 'Slide') : 'New slide')
<x-admin.layout :title="$title">
    <x-admin.page-header :title="$title" :breadcrumbs="['Content' => route('admin.content.index'), 'Hero slides' => route('admin.content.hero-slides.index'), $title => null]">
        <x-slot:actions><button type="submit" form="slide-form" class="btn-cta">Save</button></x-slot:actions>
    </x-admin.page-header>
    <form id="slide-form" method="POST" enctype="multipart/form-data" action="{{ $slide->exists ? route('admin.content.hero-slides.update', $slide) : route('admin.content.hero-slides.store') }}" novalidate>
        @csrf
        @if ($slide->exists) @method('PUT') @endif
        <x-admin.form-section title="Slide">
            <div class="md:col-span-6 lg:col-span-3">
                @if ($preview = \App\Services\MediaService::previewUrl($slide->image))
                    <img src="{{ $preview }}" alt="" class="aspect-video w-full rounded-card border border-ink-100 object-cover">
                @else
                    <div class="grid aspect-video w-full place-items-center rounded-card border border-dashed border-ink-300 bg-ink-100 text-sm text-ink-500">The photo appears here after saving.</div>
                @endif
            </div>
            <div class="grid content-start gap-5 md:col-span-6 lg:col-span-3">
                @php($error = $errors->first('image_file'))
                <div data-field>
                    <label for="f-image-file" class="form-label">{{ $slide->image ? 'Replace photo' : 'Photo' }}@unless ($slide->image)<span class="text-error"> *</span>@endunless</label>
                    <input id="f-image-file" name="image_file" type="file" accept="image/jpeg,image/png,image/webp" @class(['form-control', 'is-invalid' => $error]) aria-describedby="f-image-file-hint">
                    @if ($error)<p class="form-error">{{ $error }}</p>@else<p id="f-image-file-hint" class="form-hint">JPG or WebP, landscape, at least 1920×1080, max 5 MB.</p>@endif
                </div>
                <div>
                    <x-admin.translatable name="alt" label="Alt text" :value="$slide->getTranslations('alt')" span="" />
                    <p class="form-hint">Describes the photo for screen readers.</p>
                </div>
                <div class="grid grid-cols-2 items-end gap-5">
                    <x-admin.input name="sort" label="Sort order" type="number" min="0" :value="$slide->sort" hint="Empty puts it last." span="" />
                    <x-admin.switch name="is_active" label="Active" :checked="$slide->is_active" span="pb-7" />
                </div>
            </div>
        </x-admin.form-section>
    </form>
</x-admin.layout>
