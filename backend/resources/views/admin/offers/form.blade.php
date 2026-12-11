@php
    $title = $offer->exists ? (string) $offer->translate('title', 'en') : 'New offer';
    $theme = old('theme', $offer->theme?->value ?? 'ocean');
    $art = \App\Services\MediaService::previewUrl($offer->image);
    $themes = collect(\App\Enums\OfferTheme::cases())->mapWithKeys(fn ($case) => [$case->value => $case->colors()]);
@endphp
<x-admin.layout :title="$title">
    <x-admin.page-header :title="$title" :breadcrumbs="['Content' => route('admin.content.index'), 'Offers' => route('admin.content.offers.index'), $title => null]">
        <x-slot:actions><button type="submit" form="offer-form" class="btn-cta">Save</button></x-slot:actions>
    </x-admin.page-header>
    <div class="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <form id="offer-form" method="POST" enctype="multipart/form-data" action="{{ $offer->exists ? route('admin.content.offers.update', $offer) : route('admin.content.offers.store') }}" class="space-y-6" novalidate data-offer-form>
            @csrf
            @if ($offer->exists) @method('PUT') @endif
            <x-admin.form-section title="Card text">
                <x-admin.translatable name="title" label="Title" :value="$offer->getTranslations('title')" required-locale="en" />
                <x-admin.translatable name="subtitle" label="Subtitle" :value="$offer->getTranslations('subtitle')" />
                <x-admin.translatable name="cta_label" label="Button label" :value="$offer->getTranslations('cta_label')" required-locale="en" span="md:col-span-3" />
                <x-admin.input name="link" label="Link" :value="$offer->link" required hint="A site path such as /trips, or a full URL." />
                <x-admin.input name="badge" label="Discount sticker" :value="$offer->badge" placeholder="e.g. 30%" maxlength="12" hint="Shows the “up to … OFF” sticker. Leave empty to hide it." span="md:col-span-6" />
            </x-admin.form-section>

            <x-admin.form-section title="Look">
                <fieldset class="md:col-span-6">
                    <legend class="form-label">Theme<span class="text-error"> *</span></legend>
                    <div class="grid gap-3 sm:grid-cols-3">
                        @foreach (\App\Enums\OfferTheme::cases() as $case)
                            @php([$from, $to] = $case->colors())
                            <label class="cursor-pointer">
                                <input type="radio" name="theme" value="{{ $case->value }}" class="peer sr-only" @checked($theme === $case->value)>
                                <span class="flex items-center gap-3 rounded-card border border-ink-300 bg-white px-3 py-3 peer-checked:border-2 peer-checked:border-brand-700 peer-checked:font-semibold peer-focus-visible:ring-2 peer-focus-visible:ring-primary-500">
                                    <span class="size-8 shrink-0 rounded-control" style="background: linear-gradient(135deg, {{ $from }}, {{ $to }})"></span>
                                    <span class="text-sm text-ink-900">{{ $case->label() }}</span>
                                </span>
                            </label>
                        @endforeach
                    </div>
                    @error('theme')<p class="form-error">{{ $message }}</p>@enderror
                </fieldset>
                <x-admin.image-upload name="image" label="Artwork" :value="$offer->image" hint="Cut-out PNG or WebP with a transparent background, max 5 MB. It rises above the card." />
            </x-admin.form-section>

            <x-admin.form-section title="Schedule and visibility" description="Outside these dates the card is hidden from the website.">
                <x-admin.input name="starts_on" label="Starts on" type="date" :value="$offer->starts_on?->toDateString()" span="md:col-span-2" />
                <x-admin.input name="ends_on" label="Ends on" type="date" :value="$offer->ends_on?->toDateString()" span="md:col-span-2" />
                <x-admin.input name="sort" label="Sort order" type="number" min="0" :value="$offer->sort" hint="Empty puts it last." span="md:col-span-1" />
                <x-admin.switch name="is_active" label="Active" :checked="$offer->is_active" span="md:col-span-1 md:pt-8" />
            </x-admin.form-section>
        </form>

        <x-admin.card title="Preview" subtitle="How the card looks on the home page." class="xl:sticky xl:top-20">
            <div class="rounded-card bg-sand-50 px-4 pt-16 pb-8">
                <div data-preview="card" class="relative min-h-[190px] rounded-[20px] p-6 text-white shadow-lg" style="background: linear-gradient(135deg, {{ $themes[$theme][0] }}, {{ $themes[$theme][1] }})">
                    <div class="relative z-10 max-w-[55%]">
                        <p data-preview="title" class="font-display text-xl leading-tight font-semibold">{{ $offer->translate('title', 'en') ?: 'Offer title' }}</p>
                        <p data-preview="subtitle" class="mt-1.5 text-xs text-white/85">{{ $offer->translate('subtitle', 'en') }}</p>
                    </div>
                    <span data-preview="cta" class="relative z-10 mt-5 inline-flex items-center gap-1.5 rounded-pill px-4 py-2 text-xs font-bold {{ $theme === 'sunset' ? 'bg-white text-[#c2410c]' : 'bg-gold-500 text-brand-navy-900' }}">{{ $offer->translate('cta_label', 'en') ?: 'Button' }} <x-admin.icon name="chevron-right" size="14" /></span>
                    @if ($art)
                        <span class="absolute right-0 bottom-0 h-[calc(100%+48px)] w-[52%] overflow-hidden rounded-br-[20px]"><img src="{{ $art }}" alt="" class="absolute right-0 bottom-0 max-h-[70%] w-full object-contain object-bottom"></span>
                    @endif
                    <span data-preview="badge" class="absolute -right-3 -bottom-6 {{ $offer->badge && ! $art ? '' : 'hidden' }}">@include('admin.offers.partials.badge', ['value' => $offer->badge ?: '30%', 'size' => 120])</span>
                </div>
            </div>
        </x-admin.card>
    </div>

    @push('scripts')
        <script>
            // Live preview of the English text, theme and sticker while editing.
            (() => {
                const form = document.querySelector('[data-offer-form]');
                const q = (name) => document.querySelector(`[data-preview="${name}"]`);
                const themes = @json($themes);
                const hasArt = @json((bool) $art);
                const value = (name) => form.querySelector(`[name="${name}"]`)?.value.trim() ?? '';
                const update = () => {
                    q('title').textContent = value('title[en]') || 'Offer title';
                    q('subtitle').textContent = value('subtitle[en]');
                    q('cta').firstChild.textContent = (value('cta_label[en]') || 'Button') + ' ';
                    const theme = form.querySelector('[name="theme"]:checked')?.value ?? 'ocean';
                    q('card').style.background = `linear-gradient(135deg, ${themes[theme][0]}, ${themes[theme][1]})`;
                    q('cta').className = q('cta').className.replace(/bg-\S+ text-\S+$/, theme === 'sunset' ? 'bg-white text-[#c2410c]' : 'bg-gold-500 text-brand-navy-900');
                    const badge = value('badge');
                    q('badge').classList.toggle('hidden', !badge || hasArt);
                    if (badge) q('badge-text').textContent = badge;
                };
                form.addEventListener('input', update);
                form.addEventListener('change', update);
            })();
        </script>
    @endpush
</x-admin.layout>
