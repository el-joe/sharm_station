<?php

namespace App\DTOs\HomeContent;

use App\Enums\OfferTheme;
use Illuminate\Foundation\Http\FormRequest;

final readonly class OfferData
{
    /**
     * @param  array<string, string>  $title
     * @param  array<string, string>  $subtitle
     * @param  array<string, string>  $ctaLabel
     */
    public function __construct(
        public array $title,
        public array $subtitle,
        public array $ctaLabel,
        public string $link,
        public OfferTheme $theme,
        public ?string $badge = null,
        public ?string $startsOn = null,
        public ?string $endsOn = null,
        public ?int $sort = null,
        public bool $isActive = true,
    ) {}

    public static function fromRequest(FormRequest $request): self
    {
        $data = $request->validated();
        $filled = fn (mixed $values): array => array_filter((array) $values, fn ($value): bool => filled($value));

        return new self(
            title: $filled($data['title']),
            subtitle: $filled($data['subtitle'] ?? []),
            ctaLabel: $filled($data['cta_label']),
            link: (string) $data['link'],
            theme: OfferTheme::from((string) $data['theme']),
            badge: filled($data['badge'] ?? null) ? (string) $data['badge'] : null,
            startsOn: $data['starts_on'] ?? null,
            endsOn: $data['ends_on'] ?? null,
            sort: isset($data['sort']) ? (int) $data['sort'] : null,
            isActive: (bool) ($data['is_active'] ?? false),
        );
    }

    /**
     * @return array<string, mixed>
     */
    public function toAttributes(): array
    {
        $attributes = [
            'title' => $this->title,
            'subtitle' => $this->subtitle === [] ? null : $this->subtitle,
            'cta_label' => $this->ctaLabel,
            'link' => $this->link,
            'theme' => $this->theme,
            'badge' => $this->badge,
            'starts_on' => $this->startsOn,
            'ends_on' => $this->endsOn,
            'is_active' => $this->isActive,
        ];

        return $this->sort === null ? $attributes : [...$attributes, 'sort' => $this->sort];
    }
}
