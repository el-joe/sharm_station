@php($title = $destination->exists ? (string) $destination->name : 'New destination')
<x-admin.layout :title="$title">
    <x-admin.page-header :title="$title" :breadcrumbs="['Catalogue' => null, 'Destinations' => route('admin.destinations.index'), $title => null]">
        <x-slot:actions><button type="submit" form="destination-form" class="btn-cta">Save</button></x-slot:actions>
    </x-admin.page-header>
    <form id="destination-form" method="POST" enctype="multipart/form-data" action="{{ $destination->exists ? route('admin.destinations.update', $destination) : route('admin.destinations.store') }}" novalidate>
        @csrf
        @if ($destination->exists) @method('PUT') @endif
        <x-admin.form-section title="Destination">
            <x-admin.translatable name="name" label="Name" :value="$destination->getTranslations('name')" span="md:col-span-4" required-locale="en" />
            <x-admin.input name="slug" label="Slug" :value="$destination->slug" hint="Generated from the English name when empty." span="md:col-span-2" />
            <x-admin.translatable name="description" label="Description" type="textarea" :value="$destination->getTranslations('description')" />
            <x-admin.image-upload name="image" label="Image" :value="$destination->image" />
            <x-admin.image-upload name="banner_image" label="Banner image" :value="$destination->banner_image" hint="Wide photo (about 3:1) behind “Hotels in …” on the Stays page. The image above is used when empty." />
            <div class="md:col-span-6">
                <label class="form-label" for="f-catalog_pdf_file">Catalogue (PDF)</label>
                @if ($destination->catalog_pdf)
                    <p class="mb-2 flex flex-wrap items-center gap-3 text-sm">
                        <a href="{{ $destination->catalog_pdf }}" target="_blank" rel="noopener" class="btn-link"><x-admin.icon name="external" size="14" /> Current catalogue</a>
                        <label class="inline-flex items-center gap-2"><input type="checkbox" name="remove_catalog_pdf" value="1"> Remove</label>
                    </p>
                @endif
                <input id="f-catalog_pdf_file" type="file" name="catalog_pdf_file" accept="application/pdf" @class(['form-control', 'is-invalid' => $errors->has('catalog_pdf_file')])>
                <p class="form-hint">Shown as “Catalogue” on the destination card of the home page and opened in the site's catalogue viewer. PDF up to 30 MB.</p>
                @error('catalog_pdf_file')<p class="form-error">{{ $message }}</p>@enderror
            </div>
            <x-admin.input name="sort" label="Sort order" type="number" min="0" :value="$destination->sort ?? 0" span="md:col-span-1" />
            <x-admin.switch name="is_active" label="Active" :checked="$destination->is_active" span="md:col-span-1" />
        </x-admin.form-section>
    </form>
</x-admin.layout>
