{{-- Meta title and description of a product per language (SeoService: English in seo.title/description, others in seo.locales). --}}
@php
    $fields = [
        'en' => ['English', 'seo[title]', 'seo[description]', $seo['title'] ?? null, $seo['description'] ?? null],
        'it' => ['Italiano', 'seo[locales][it][meta_title]', 'seo[locales][it][meta_description]', $seo['locales']['it']['meta_title'] ?? null, $seo['locales']['it']['meta_description'] ?? null],
    ];
@endphp
<x-admin.form-section title="SEO" :description="$description.' Italian falls back to English.'">
    @foreach ($fields as $locale => [$language, $titleName, $descriptionName, $titleValue, $descriptionValue])
        <div class="md:col-span-3">
            <x-admin.input :name="$titleName" :label="'Meta title ('.$language.')'" :value="$titleValue" maxlength="70" :id="'seo-title-'.$locale" :lang="$locale" span="" />
            <p class="form-hint text-right"><span data-char-count-for="seo-title-{{ $locale }}" class="tabular-nums"></span></p>
            <x-admin.textarea :name="$descriptionName" :label="'Meta description ('.$language.')'" :value="$descriptionValue" :rows="3" maxlength="170" :id="'seo-description-'.$locale" :lang="$locale" span="" />
            <p class="form-hint text-right"><span data-char-count-for="seo-description-{{ $locale }}" class="tabular-nums"></span></p>
        </div>
    @endforeach
</x-admin.form-section>
