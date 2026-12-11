<?php

namespace App\DTOs\HomeContent;

use Illuminate\Foundation\Http\FormRequest;

final readonly class HeroSlideData
{
    /**
     * @param  array<string, string>  $alt
     */
    public function __construct(
        public array $alt = [],
        public ?int $sort = null,
        public bool $isActive = true,
    ) {}

    public static function fromRequest(FormRequest $request): self
    {
        $data = $request->validated();

        return new self(
            alt: array_filter((array) ($data['alt'] ?? []), fn ($value): bool => filled($value)),
            sort: isset($data['sort']) ? (int) $data['sort'] : null,
            isActive: (bool) ($data['is_active'] ?? false),
        );
    }

    /**
     * @return array<string, mixed>
     */
    public function toAttributes(): array
    {
        return array_filter([
            'alt' => $this->alt === [] ? null : $this->alt,
            'sort' => $this->sort,
            'is_active' => $this->isActive,
        ], fn ($value, string $key): bool => $value !== null || $key === 'alt', ARRAY_FILTER_USE_BOTH);
    }
}
