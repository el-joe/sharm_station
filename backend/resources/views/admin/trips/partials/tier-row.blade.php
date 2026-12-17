{{-- One private party size. Its all-year price for everyone is the hidden input, edited in the Prices card (modules/pricing.js). --}}
@php($err = fn (string $key) => $errors->first("private_tiers.{$index}.{$key}"))
@php($key = empty($row['id']) ? "new-{$index}" : $row['id'])
<div data-repeater-row data-tier class="text-sm text-ink-700">
    @if (! empty($row['id']))<input type="hidden" name="private_tiers[{{ $index }}][id]" value="{{ $row['id'] }}">@endif
    <input type="hidden" name="private_tiers[{{ $index }}][price_per_person]" value="{{ $row['price_per_person'] ?? '' }}" data-price-field="tier_prices.{{ $key }}" @if ($err('price_per_person')) data-invalid @endif>
    <div class="flex flex-wrap items-center gap-2">
        <span data-tier-dot class="size-3 shrink-0 rounded-full bg-ink-300" aria-hidden="true"></span>
        <span class="hidden sm:inline">From</span>
        <input type="number" min="1" name="private_tiers[{{ $index }}][min_people]" data-tier-min value="{{ $row['min_people'] ?? '' }}" aria-label="From people" @class(['form-control w-18!', 'is-invalid' => $err('min_people')])>
        <span>to</span>
        <input type="number" min="1" name="private_tiers[{{ $index }}][max_people]" data-tier-max value="{{ $row['max_people'] ?? '' }}" placeholder="Any" aria-label="To people" @class(['form-control w-18!', 'is-invalid' => $err('max_people')])>
        <span>people</span>
        <button type="button" data-repeater-remove class="ml-auto rounded-control p-2 text-ink-500 hover:bg-error/10 hover:text-error" aria-label="Remove party size"><x-admin.icon name="trash" size="18" /></button>
    </div>
    <details class="mt-1 ml-5" data-tier-children data-name="private_tiers[{{ $index }}][child_prices]" data-prices='@json((object) ($row['child_prices'] ?? []))' hidden>
        <summary class="cursor-pointer text-xs font-semibold text-primary-700">Own child prices for this size</summary>
        <div data-tier-child-fields class="flex flex-wrap gap-3 pt-2"></div>
    </details>
    @foreach (['min_people', 'max_people', 'price_per_person'] as $field)
        @if ($err($field))<p class="form-error">{{ $err($field) }}</p>@endif
    @endforeach
</div>
