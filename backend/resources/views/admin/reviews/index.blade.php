@php
    $productKey = fn ($review) => $review?->reviewable_type ? $review->reviewable_type.':'.$review->reviewable_id : null;
    $selectedProduct = old('product', $productKey($selected));
@endphp
<x-admin.layout title="Guest reviews">
    <x-admin.page-header title="Guest reviews" :breadcrumbs="['Content' => null, 'Guest reviews' => null]"
                         subtitle="Reviews shown on trip, package, accommodation and transfer pages: written by clients after a completed booking (approve them first) or added here. The home page keeps the Google reviews.">
        <x-slot:actions><a href="{{ route('admin.reviews.index', ['new' => 1]) }}" class="btn-cta">Add review</a></x-slot:actions>
    </x-admin.page-header>

    <div class="mb-4 flex flex-wrap gap-2">
        @foreach (['' => 'All'] + \App\Models\Review::STATUSES as $key => $label)
            <a href="{{ route('admin.reviews.index', $key !== '' ? ['status' => $key] : []) }}" @if (($status ?? '') === $key) aria-current="page" @endif
               class="rounded-pill border px-3 py-1.5 text-sm {{ ($status ?? '') === $key ? 'border-primary-700 bg-primary-700 text-white' : 'border-ink-300 bg-white text-ink-700 hover:bg-ink-100' }}">
                {{ $label }}@if ($key !== '') ({{ $counts[$key] ?? 0 }})@endif
            </a>
        @endforeach
    </div>

    <div class="grid gap-4 2xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <x-admin.card :padding="false">
            <div class="overflow-x-auto"><table class="admin-table min-w-[480px]">
                <thead><tr><th scope="col">Review</th><th scope="col">Product</th><th scope="col">Status</th></tr></thead>
                <tbody>
                    @forelse ($reviews as $review)
                        <tr @class(['bg-primary-100/50' => $selected?->id === $review->id])>
                            <td>
                                <a href="{{ route('admin.reviews.index', ['review' => $review->id, 'status' => $status]) }}" class="font-medium hover:underline">{{ $review->author_name }}</a>
                                <span class="ml-1 text-gold-500" aria-label="{{ $review->rating }} out of 5">{{ str_repeat('★', $review->rating) }}</span>
                                <span class="block max-w-56 truncate 2xl:max-w-xs text-xs text-ink-500">{{ $review->title ? $review->title.' — ' : '' }}{{ $review->body }}</span>
                                <span class="chip mt-1 {{ $review->source === 'client' ? 'bg-primary-100 text-primary-700' : 'bg-ink-100 text-ink-700' }}">{{ $review->source === 'client' ? 'Client · booking' : 'Added by staff' }}</span>
                            </td>
                            <td class="min-w-36 text-sm">{{ $review->reviewable?->getAttribute('title') ?? $review->reviewable?->getAttribute('name') ?? '—' }}<span class="block text-xs text-ink-500">{{ \App\Models\Review::REVIEWABLE_TYPES[$review->reviewable_type] ?? $review->reviewable_type }}</span></td>
                            <td><span class="chip {{ ['approved' => 'bg-success/10 text-success', 'pending' => 'bg-gold-500/15 text-ink-900', 'rejected' => 'bg-error/10 text-error'][$review->status] ?? '' }}">{{ \App\Models\Review::STATUSES[$review->status] ?? $review->status }}</span>
                                <div class="mt-1 whitespace-nowrap">
                                @foreach (['approved' => 'Approve', 'rejected' => 'Reject'] as $to => $label)
                                    @if ($review->status !== $to)
                                        <form method="POST" action="{{ route('admin.reviews.status', $review) }}" class="inline">@csrf @method('PATCH')
                                            <input type="hidden" name="status" value="{{ $to }}"><button type="submit" class="btn-link {{ $to === 'rejected' ? 'text-error' : '' }}">{{ $label }}</button>
                                        </form>
                                    @endif
                                @endforeach
                            </div></td>
                        </tr>
                    @empty
                        <tr><td colspan="3" class="text-ink-500">No reviews yet.</td></tr>
                    @endforelse
                </tbody>
            </table></div>
            <div class="p-4">{{ $reviews->links() }}</div>
        </x-admin.card>

        @if ($selected)
            <x-admin.card :title="$selected->exists ? 'Edit review' : 'Add review'" :subtitle="$selected->booking_id ? 'Written by a client of booking '.$selected->booking?->reference : 'Shown as a guest review on the product page once approved.'">
                <form id="review-form" method="POST" action="{{ $selected->exists ? route('admin.reviews.update', $selected) : route('admin.reviews.store') }}" class="grid grid-cols-1 gap-4 md:grid-cols-6" novalidate>
                    @csrf
                    @if ($selected->exists) @method('PUT') @endif
                    <div class="md:col-span-6">
                        <label class="form-label" for="f-product">Product<span class="text-error"> *</span></label>
                        <select id="f-product" name="product" data-s2 @class(['form-control', 'is-invalid' => $errors->has('product')])>
                            <option value="">Choose a product</option>
                            @foreach ($products as $group => $options)
                                <optgroup label="{{ $group }}">
                                    @foreach ($options as $value => $name)
                                        <option value="{{ $value }}" @selected($selectedProduct === $value)>{{ $name }}</option>
                                    @endforeach
                                </optgroup>
                            @endforeach
                        </select>
                        @error('product')<p class="form-error">{{ $message }}</p>@enderror
                    </div>
                    <x-admin.input name="author_name" label="Guest name" :value="$selected->author_name" required span="md:col-span-3" />
                    <x-admin.input name="author_country" label="Country" :value="$selected->author_country" span="md:col-span-3" />
                    <x-admin.select name="rating" label="Rating" :options="[5 => '★★★★★ 5', 4 => '★★★★ 4', 3 => '★★★ 3', 2 => '★★ 2', 1 => '★ 1']" :selected="$selected->rating" :select2="false" span="md:col-span-2" />
                    <x-admin.select name="locale" label="Language" :options="['en' => 'English', 'it' => 'Italiano']" :selected="$selected->locale" :select2="false" span="md:col-span-2" />
                    <x-admin.input name="travelled_on" label="Travelled on" type="date" :value="$selected->travelled_on?->toDateString()" span="md:col-span-2" />
                    <x-admin.input name="title" label="Title" :value="$selected->title" span="md:col-span-6" />
                    <x-admin.textarea name="body" label="Review" :value="$selected->body" :rows="5" />
                    <x-admin.select name="status" label="Status" :options="\App\Models\Review::STATUSES" :selected="$selected->status" :select2="false" span="md:col-span-3" />
                </form>
                <div class="mt-6 flex flex-wrap justify-end gap-3 border-t border-ink-100 pt-5">
                    @if ($selected->exists)
                        <form method="POST" action="{{ route('admin.reviews.destroy', $selected) }}" data-confirm="Delete this review? This cannot be undone.">@csrf @method('DELETE')
                            <button type="submit" class="btn-danger">Delete</button>
                        </form>
                    @endif
                    <button type="submit" form="review-form" class="btn-cta">Save review</button>
                </div>
            </x-admin.card>
        @endif
    </div>
</x-admin.layout>
