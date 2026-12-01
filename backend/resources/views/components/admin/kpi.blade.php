@props(['label', 'value', 'icon' => 'calendar', 'hint' => null])
<div class="card p-4 sm:p-5">
    <div class="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
        <span class="grid size-11 place-items-center rounded-full bg-primary-100 text-primary-700"><x-admin.icon :name="$icon" /></span>
        <p class="text-sm text-ink-700">{{ $label }}</p>
    </div>
    <p class="mt-2 font-sans text-2xl sm:mt-4 sm:text-3xl font-bold tracking-tight text-ink-900">{{ $value }}</p>
    @if ($hint)<p class="mt-2 text-xs text-ink-500">{{ $hint }}</p>@endif
</div>
