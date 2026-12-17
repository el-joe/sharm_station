{{-- Card heading with an icon tile. $tone: navy (default), orange, green. --}}
@props(['icon', 'title', 'text' => null, 'tone' => 'navy'])
<div {{ $attributes->class('flex flex-wrap items-start justify-between gap-3') }}>
    <div class="flex min-w-0 items-start gap-3">
        <span @class(['grid size-10 shrink-0 place-items-center rounded-xl', 'bg-primary-100 text-primary-700' => $tone === 'navy', 'bg-brand-100 text-brand-700' => $tone === 'orange', 'bg-success/10 text-success' => $tone === 'green'])><x-admin.icon :name="$icon" size="20" /></span>
        <div class="min-w-0">
            <h2 class="text-lg font-semibold text-ink-900" style="font-family: var(--font-sans)">{{ $title }}</h2>
            @if ($text)<p class="text-sm text-ink-500">{{ $text }}</p>@endif
        </div>
    </div>
    {{ $slot }}
</div>
