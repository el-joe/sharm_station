{{-- "Up to X OFF" starburst sticker, same shape as the website card. --}}
@props(['value', 'size' => 120])
@php
    $points = [];
    for ($i = 0; $i < 28; $i++) {
        $r = $i % 2 ? 43 : 50;
        $a = M_PI * $i / 14 - M_PI / 2;
        $points[] = round(50 + $r * cos($a), 1).','.round(50 + $r * sin($a), 1);
    }
@endphp
<svg viewBox="0 0 100 100" width="{{ $size }}" height="{{ $size }}" {{ $attributes->merge(['aria-hidden' => 'true']) }} style="transform: rotate(-10deg)">
    <polygon points="{{ implode(' ', $points) }}" fill="#e8364e" stroke="#fff" stroke-width="2" />
    <g transform="rotate(-8 50 28)"><rect x="29" y="21" width="42" height="13" rx="2" fill="#f59e0b" /><text x="50" y="30.5" text-anchor="middle" font-size="8" font-weight="800" fill="#fff" font-family="Inter, sans-serif" letter-spacing=".8">UP TO</text></g>
    <text x="50" y="62" text-anchor="middle" font-size="{{ mb_strlen($value) > 3 ? 20 : 27 }}" font-weight="900" fill="#fff" font-family="Inter, sans-serif" data-preview="badge-text">{{ $value }}</text>
    <text x="50" y="77" text-anchor="middle" font-size="9" font-weight="800" fill="#fff" font-family="Inter, sans-serif" letter-spacing="2">OFF</text>
</svg>
