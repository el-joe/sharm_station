<x-admin.layout title="Offers">
    <x-admin.page-header title="Offers" :breadcrumbs="['Content' => route('admin.content.index'), 'Offers' => null]" subtitle="Cards in “Offers for you” on the home page. Expired or inactive offers are hidden.">
        <x-slot:actions><a href="{{ route('admin.content.offers.create') }}" class="btn-cta"><x-admin.icon name="plus" size="18" /> New offer</a></x-slot:actions>
    </x-admin.page-header>
    <x-admin.card :padding="false">
        <div class="overflow-x-auto">
            <table class="w-full min-w-[760px] text-sm">
                <thead class="border-b border-ink-100 text-left text-xs font-semibold text-ink-700">
                    <tr><th class="px-6 py-3">Offer</th><th class="px-3 py-3">Theme</th><th class="px-3 py-3">Shown</th><th class="px-3 py-3">Sort</th><th class="px-3 py-3">Status</th><th class="px-6 py-3"><span class="sr-only">Actions</span></th></tr>
                </thead>
                <tbody class="divide-y divide-ink-100">
                    @forelse ($offers as $offer)
                        @php([$from] = $offer->theme->colors())
                        <tr>
                            <td class="px-6 py-3">
                                <div class="flex items-center gap-4">
                                    @include('admin.offers.partials.thumb', ['offer' => $offer])
                                    <div class="min-w-0">
                                        <a href="{{ route('admin.content.offers.edit', $offer) }}" class="font-semibold text-ink-900 hover:underline">{{ $offer->translate('title', 'en') }}</a>
                                        <p class="mt-0.5 flex items-center gap-1 truncate text-xs text-ink-500"><x-admin.icon name="external" size="12" /> {{ $offer->link }}</p>
                                    </div>
                                </div>
                            </td>
                            <td class="px-3 py-3"><span class="inline-flex items-center gap-2"><span class="size-3.5 rounded-[4px]" style="background: {{ $from }}"></span>{{ $offer->theme->label() }}</span></td>
                            <td class="px-3 py-3 whitespace-nowrap">
                                @if ($offer->starts_on || $offer->ends_on)
                                    {{ $offer->starts_on?->format('j M Y') ?? 'Now' }} – {{ $offer->ends_on?->format('j M Y') ?? 'no end' }}
                                @else
                                    Always
                                @endif
                            </td>
                            <td class="px-3 py-3">{{ $offer->sort }}</td>
                            <td class="px-3 py-3"><x-admin.status-chip :status="$offer->status()" /></td>
                            <td class="px-6 py-3">
                                <div class="flex items-center justify-end gap-3">
                                    <a href="{{ route('admin.content.offers.edit', $offer) }}" class="btn-link text-sm">Edit</a>
                                    <form method="POST" action="{{ route('admin.content.offers.destroy', $offer) }}" data-confirm="Delete the offer “{{ $offer->translate('title', 'en') }}”?">
                                        @csrf @method('DELETE')<button type="submit" class="text-sm font-semibold text-error hover:underline">Delete</button>
                                    </form>
                                </div>
                            </td>
                        </tr>
                    @empty
                        <tr><td colspan="6" class="px-6 py-10 text-center text-ink-500">No offers yet. The section is hidden on the home page until you add one.</td></tr>
                    @endforelse
                </tbody>
            </table>
        </div>
    </x-admin.card>
</x-admin.layout>
