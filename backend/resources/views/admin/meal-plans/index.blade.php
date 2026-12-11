@php
    $isNew = ! $selected->exists;
    $used = (int) ($selected->room_plans_count ?? 0);
@endphp
<x-admin.layout title="Meal plans">
    <x-admin.page-header title="Meal plans" :breadcrumbs="['Accommodation' => null, 'Meal plans' => null]"
                         subtitle="Board types guests can choose for a room. Offer them, with their supplement per guest per night, in each room’s Pricing tab.">
        <x-slot:actions><a href="{{ route('admin.meal-plans.index', ['new' => 1]) }}" class="btn-cta">Add meal plan</a></x-slot:actions>
    </x-admin.page-header>

    <div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <x-admin.card :padding="false">
            <table class="admin-table">
                <thead><tr><th scope="col">Meal plan</th><th scope="col" class="text-right">Rooms</th></tr></thead>
                <tbody>
                    @forelse ($plans as $plan)
                        <tr @class(['bg-primary-100/50' => $selected->id === $plan->id])>
                            <td>
                                <a href="{{ route('admin.meal-plans.index', ['plan' => $plan->id]) }}" class="inline-flex items-center gap-3 font-medium hover:underline" @if ($selected->id === $plan->id) aria-current="true" @endif>
                                    <span @class(['inline-grid min-w-10 place-items-center rounded-md px-2 py-1 text-xs font-bold', 'bg-brand-100 text-brand-700' => $plan->is_active, 'bg-ink-100 text-ink-500' => ! $plan->is_active])>{{ $plan->code }}</span>
                                    <span @class(['text-ink-500' => ! $plan->is_active])>{{ $plan->name }}@unless ($plan->is_active)<span class="block text-xs font-normal">Hidden on the website</span>@endunless</span>
                                </a>
                            </td>
                            <td class="text-right tabular-nums"><span class="inline-flex items-center gap-2">{{ $plan->room_plans_count }} <x-admin.icon name="chevron-right" size="16" class="text-ink-500" /></span></td>
                        </tr>
                    @empty
                        <tr><td colspan="2" class="text-ink-500">No meal plans yet. Add Room only, Bed &amp; breakfast, Half board…</td></tr>
                    @endforelse
                </tbody>
            </table>
        </x-admin.card>

        <x-admin.card :title="$isNew ? 'New meal plan' : 'Edit meal plan: '.$selected->name"
                      :subtitle="$isNew ? 'Name it, then offer it in the rooms’ Pricing tab.' : 'Offered by '.$used.' '.($used === 1 ? 'room' : 'rooms').' · code '.$selected->code">
            <form id="meal-plan-form" method="POST" action="{{ $isNew ? route('admin.meal-plans.store') : route('admin.meal-plans.update', $selected) }}" class="space-y-5" novalidate>
                @csrf
                @unless ($isNew) @method('PUT') @endunless
                <div class="grid grid-cols-1 gap-5 md:grid-cols-6">
                    <x-admin.input name="code" label="Code" :value="$selected->code" required hint="Short code shown in the admin and on vouchers (e.g. HB)." span="md:col-span-2" />
                    <x-admin.input name="name[en]" label="Name" :value="$selected->getTranslations('name')['en'] ?? ''" required span="md:col-span-2" />
                    <x-admin.input name="name[it]" label="Name (Italiano)" :value="$selected->getTranslations('name')['it'] ?? ''" span="md:col-span-2" />
                    <x-admin.input name="description[en]" label="Description" :value="$selected->getTranslations('description')['en'] ?? ''" hint="Shown under the plan name in the room’s plan list." span="md:col-span-3" />
                    <x-admin.input name="description[it]" label="Description (Italiano)" :value="$selected->getTranslations('description')['it'] ?? ''" span="md:col-span-3" />
                    <x-admin.input name="sort" label="Sort order" type="number" min="0" :value="$selected->sort ?? 0" span="md:col-span-2" />
                    <x-admin.switch name="is_active" label="Show on the website" :checked="$selected->is_active ?? true" description="Hidden plans stay on rooms and past bookings but guests cannot choose them." span="md:col-span-4" />
                </div>
                <p class="flex items-start gap-2 rounded-lg bg-sand-50 p-3 text-sm text-ink-700">
                    <x-admin.icon name="info" size="16" class="mt-0.5 shrink-0 text-primary-700" />
                    Supplements are set per room (Rooms → Pricing → Meal plans). The included plan of a room costs nothing extra.
                </p>
            </form>
            <div class="mt-6 flex flex-wrap justify-end gap-3 border-t border-ink-100 pt-5">
                @unless ($isNew)
                    <form method="POST" action="{{ route('admin.meal-plans.destroy', $selected) }}" data-confirm="Delete “{{ $selected->name }}”? It is removed from {{ $used }} {{ $used === 1 ? 'room' : 'rooms' }}; booked rooms keep its name. This cannot be undone.">
                        @csrf @method('DELETE')
                        <button type="submit" class="btn-danger">Delete meal plan</button>
                    </form>
                @endunless
                <button type="submit" form="meal-plan-form" class="btn-cta">Save meal plan</button>
            </div>
        </x-admin.card>
    </div>
</x-admin.layout>
