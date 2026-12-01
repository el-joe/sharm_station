<span {{ $attributes->class(['chip', $classes]) }}>
    @if ($icon)
        <x-admin.icon :name="$icon" size="14" class="shrink-0" />
    @else
        <span class="size-1.5 rounded-full bg-current" aria-hidden="true"></span>
    @endif
    {{ $label }}
</span>
