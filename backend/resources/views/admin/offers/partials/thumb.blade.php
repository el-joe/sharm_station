{{-- Small gradient tile with the artwork (or sticker) of an offer. --}}
@props(['offer'])
@php([$from, $to] = $offer->theme->colors())
@php($art = \App\Services\MediaService::previewUrl($offer->image))
<span class="relative grid h-16 w-24 shrink-0 place-items-center overflow-hidden rounded-image" style="background: linear-gradient(135deg, {{ $from }}, {{ $to }})">
    @if ($art)
        <img src="{{ $art }}" alt="" class="max-h-14 max-w-20 object-contain drop-shadow">
    @elseif ($offer->badge)
        @include('admin.offers.partials.badge', ['value' => $offer->badge, 'size' => 52])
    @endif
</span>
