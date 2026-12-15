@php
    $isNew = ! $selected->exists;
    $selectedIcon = old('icon', $selected->icon ?? 'check');
@endphp
<x-admin.layout title="Trip card features">
    <x-admin.page-header title="Trip card features" :breadcrumbs="['Catalogue' => null, 'Trip card features' => null]"
                         subtitle="“What's included” chips with an icon on trip and Nile cards (up to 3 per trip). Pick them in each trip's Basics tab.">
        <x-slot:actions><a href="{{ route('admin.trip-card-features.index', ['new' => 1]) }}" class="btn-cta">Add feature</a></x-slot:actions>
    </x-admin.page-header>

    <div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        <x-admin.card :padding="false">
            <table class="admin-table">
                <thead><tr><th scope="col">Feature</th><th scope="col" class="text-right">Used by</th></tr></thead>
                <tbody>
                    @forelse ($features as $amenity)
                        <tr @class(['bg-primary-100/50' => $selected->id === $amenity->id])>
                            <td>
                                <a href="{{ route('admin.trip-card-features.index', ['feature' => $amenity->id]) }}" class="inline-flex items-center gap-3 font-medium hover:underline" @if ($selected->id === $amenity->id) aria-current="true" @endif>
                                    <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-primary-100 text-primary-700"><x-admin.amenity-icon :icon="$amenity->icon" size="18" /></span>
                                    <span>{{ $amenity->name }}<span class="block text-xs font-normal text-ink-500">{{ $amenity->code }}</span></span>
                                </a>
                                @unless ($amenity->is_active)<span class="chip ml-1 bg-ink-100 text-ink-700">Hidden</span>@endunless
                            </td>
                            <td class="text-right tabular-nums"><span class="inline-flex items-center gap-2">{{ $usage[$amenity->code] ?? 0 }} <x-admin.icon name="chevron-right" size="16" class="text-ink-500" /></span></td>
                        </tr>
                    @empty
                        <tr><td colspan="2" class="text-ink-500">No card features yet.</td></tr>
                    @endforelse
                </tbody>
            </table>
        </x-admin.card>

        <x-admin.card :title="$isNew ? 'New card feature' : 'Edit card feature: '.$selected->name"
                      :subtitle="$isNew ? 'Name it and choose the icon shown on trip cards.' : 'Shown on '.($usage[$selected->code] ?? 0).' '.(($usage[$selected->code] ?? 0) === 1 ? 'trip' : 'trips').' · code '.$selected->code">
            <form id="feature-form" method="POST" action="{{ $isNew ? route('admin.trip-card-features.store') : route('admin.trip-card-features.update', $selected) }}" class="space-y-5" novalidate>
                @csrf
                @unless ($isNew) @method('PUT') @endunless
                <div class="grid grid-cols-1 gap-5 md:grid-cols-6">
                    <x-admin.input name="name[en]" label="Name" :value="$selected->getTranslations('name')['en'] ?? ''" required span="md:col-span-3" />
                    <x-admin.input name="name[it]" label="Name (Italiano)" :value="$selected->getTranslations('name')['it'] ?? ''" span="md:col-span-2" />
                    <x-admin.input name="sort" label="Sort order" type="number" min="0" :value="$selected->sort ?? 0" span="md:col-span-1" />
                </div>

                <fieldset>
                    <legend class="form-label">Icon<span class="text-error"> *</span></legend>
                    <div class="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-6 xl:grid-cols-8">
                        @foreach ($icons as $key => $label)
                            <label class="cursor-pointer" title="{{ $label }}">
                                <input type="radio" name="icon" value="{{ $key }}" class="peer sr-only" @checked($selectedIcon === $key)>
                                <span class="flex h-16 flex-col items-center justify-center gap-1 rounded-lg border border-ink-300 text-ink-700 transition-colors hover:border-primary-500 peer-checked:border-primary-700 peer-checked:bg-primary-100 peer-checked:text-primary-700 peer-focus-visible:outline-2 peer-focus-visible:outline-primary-500">
                                    <x-admin.amenity-icon :icon="$key" size="22" />
                                    <span class="w-full truncate px-1 text-center text-[11px] leading-tight">{{ $label }}</span>
                                </span>
                            </label>
                        @endforeach
                    </div>
                    @error('icon')<p class="form-error">{{ $message }}</p>@enderror
                </fieldset>

                <x-admin.switch name="is_active" label="Show on the website" :checked="$selected->is_active ?? true" description="Hidden features stay on trips but are not shown on cards." />
            </form>
            <div class="mt-6 flex flex-wrap justify-end gap-3 border-t border-ink-100 pt-5">
                @unless ($isNew)
                    <form method="POST" action="{{ route('admin.trip-card-features.destroy', $selected) }}" data-confirm="Delete “{{ $selected->name }}”? It is removed from {{ $usage[$selected->code] ?? 0 }} {{ ($usage[$selected->code] ?? 0) === 1 ? 'trip' : 'trips' }}. This cannot be undone.">
                        @csrf @method('DELETE')
                        <button type="submit" class="btn-danger">Delete feature</button>
                    </form>
                @endunless
                <button type="submit" form="feature-form" class="btn-cta">Save feature</button>
            </div>
        </x-admin.card>
    </div>
</x-admin.layout>
