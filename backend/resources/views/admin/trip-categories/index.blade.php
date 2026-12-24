@php
    $isNew = ! $selected->exists;
    $used = $usage[$selected->code] ?? 0;
@endphp
<x-admin.layout title="Trip categories">
    <x-admin.page-header title="Trip categories" :breadcrumbs="['Catalogue' => null, 'Trip categories' => null]"
                         subtitle="The categories trips can be filed under (safari, marine, cultural...). Pick one in each trip's Basics tab.">
        <x-slot:actions><a href="{{ route('admin.trip-categories.index', ['new' => 1]) }}" class="btn-cta">Add category</a></x-slot:actions>
    </x-admin.page-header>

    <div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        <x-admin.card :padding="false">
            <table class="admin-table">
                <thead><tr><th scope="col">Category</th><th scope="col" class="text-right">Trips</th></tr></thead>
                <tbody>
                    @forelse ($categories as $category)
                        <tr @class(['bg-primary-100/50' => $selected->id === $category->id])>
                            <td>
                                <a href="{{ route('admin.trip-categories.index', ['category' => $category->id]) }}" class="font-medium hover:underline" @if ($selected->id === $category->id) aria-current="true" @endif>
                                    {{ $category->name }}<span class="block text-xs font-normal text-ink-500">{{ $category->code }}</span>
                                </a>
                                @unless ($category->is_active)<span class="chip ml-1 bg-ink-100 text-ink-700">Hidden</span>@endunless
                            </td>
                            <td class="text-right tabular-nums"><span class="inline-flex items-center gap-2">{{ $usage[$category->code] ?? 0 }} <x-admin.icon name="chevron-right" size="16" class="text-ink-500" /></span></td>
                        </tr>
                    @empty
                        <tr><td colspan="2" class="text-ink-500">No categories yet.</td></tr>
                    @endforelse
                </tbody>
            </table>
        </x-admin.card>

        <x-admin.card :title="$isNew ? 'New category' : 'Edit category: '.$selected->name"
                      :subtitle="$isNew ? 'Name it in English and Italian.' : 'Used by '.$used.' '.($used === 1 ? 'trip' : 'trips').' · code '.$selected->code">
            <form id="category-form" method="POST" action="{{ $isNew ? route('admin.trip-categories.store') : route('admin.trip-categories.update', $selected) }}" class="space-y-5" novalidate>
                @csrf
                @unless ($isNew) @method('PUT') @endunless
                <div class="grid grid-cols-1 gap-5 md:grid-cols-6">
                    <x-admin.input name="name[en]" label="Name" :value="$selected->getTranslations('name')['en'] ?? ''" required span="md:col-span-3" />
                    <x-admin.input name="name[it]" label="Name (Italiano)" :value="$selected->getTranslations('name')['it'] ?? ''" span="md:col-span-2" />
                    <x-admin.input name="sort" label="Sort order" type="number" min="0" :value="$selected->sort ?? 0" span="md:col-span-1" />
                </div>
                <x-admin.switch name="is_active" label="Offer in the trip form" :checked="$selected->is_active ?? true" description="Hidden categories stay on their trips but cannot be picked for new ones." />
            </form>
            <div class="mt-6 flex flex-wrap justify-end gap-3 border-t border-ink-100 pt-5">
                @unless ($isNew)
                    <form method="POST" action="{{ route('admin.trip-categories.destroy', $selected) }}" data-confirm="Delete “{{ $selected->name }}”? {{ $used }} {{ $used === 1 ? 'trip is' : 'trips are' }} left without a category. This cannot be undone.">
                        @csrf @method('DELETE')
                        <button type="submit" class="btn-danger">Delete category</button>
                    </form>
                @endunless
                <button type="submit" form="category-form" class="btn-cta">Save category</button>
            </div>
        </x-admin.card>
    </div>
</x-admin.layout>
