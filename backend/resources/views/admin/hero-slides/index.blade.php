<x-admin.layout title="Hero slides">
    <x-admin.page-header title="Hero slides" :breadcrumbs="['Content' => route('admin.content.index'), 'Hero slides' => null]" subtitle="Photos behind the home search. They crossfade every 5 seconds in this order.">
        <x-slot:actions><a href="{{ route('admin.content.hero-slides.create') }}" class="btn-cta"><x-admin.icon name="plus" size="18" /> New slide</a></x-slot:actions>
    </x-admin.page-header>
    <x-admin.card :padding="false">
        <div data-sortable-save="{{ route('admin.content.hero-slides.reorder') }}">
            <div class="hidden grid-cols-[32px_128px_minmax(0,1fr)_64px_110px_120px] gap-4 border-b border-ink-100 px-6 py-3 text-xs font-semibold text-ink-700 md:grid">
                <span></span><span>Photo</span><span>Alt text</span><span>Sort</span><span>Status</span><span></span>
            </div>
            <ul data-sortable-list="categories" class="divide-y divide-ink-100">
                @forelse ($slides as $slide)
                    @php($preview = \App\Services\MediaService::previewUrl($slide->image))
                    <li data-sortable-id="{{ $slide->id }}" class="grid grid-cols-[32px_96px_minmax(0,1fr)] items-center gap-4 px-6 py-3 md:grid-cols-[32px_128px_minmax(0,1fr)_64px_110px_120px]">
                        <button type="button" data-drag-handle class="cursor-grab text-ink-500 hover:text-ink-900" aria-label="Drag to reorder slide {{ $loop->iteration }}"><x-admin.icon name="grip" size="18" /></button>
                        @if ($preview)
                            <img src="{{ $preview }}" alt="" class="aspect-video w-full rounded-image border border-ink-100 object-cover">
                        @else
                            <span class="grid aspect-video w-full place-items-center rounded-image bg-ink-100 text-xs text-ink-500">No photo</span>
                        @endif
                        <div class="min-w-0">
                            <a href="{{ route('admin.content.hero-slides.edit', $slide) }}" class="block truncate text-sm font-medium text-ink-900 hover:underline">{{ $slide->translate('alt', 'en') ?: 'Slide '.$loop->iteration }}</a>
                            @if ($slide->translate('alt', 'it'))<p class="truncate text-xs text-ink-500">IT: {{ $slide->translate('alt', 'it') }}</p>@endif
                        </div>
                        <span class="hidden text-sm text-ink-900 md:block">{{ $slide->sort }}</span>
                        <span class="hidden md:block"><x-admin.status-chip :status="$slide->is_active ? 'active' : 'inactive'" /></span>
                        <div class="col-span-3 flex items-center justify-end gap-3 md:col-span-1">
                            <a href="{{ route('admin.content.hero-slides.edit', $slide) }}" class="btn-link text-sm">Edit</a>
                            <form method="POST" action="{{ route('admin.content.hero-slides.destroy', $slide) }}" data-confirm="Delete this slide? The photo is removed from the home page.">
                                @csrf @method('DELETE')<button type="submit" class="text-sm font-semibold text-error hover:underline">Delete</button>
                            </form>
                        </div>
                    </li>
                @empty
                    <li class="px-6 py-10 text-center text-sm text-ink-500">No slides yet. The home page shows its default photo until you add one.</li>
                @endforelse
            </ul>
            @if ($slides->count() > 1)<p class="border-t border-ink-100 px-6 py-3 text-xs text-ink-500">Drag the handles to change the order; it is saved immediately.</p>@endif
        </div>
    </x-admin.card>
</x-admin.layout>
