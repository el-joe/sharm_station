<?php

namespace App\DTOs\ChildPolicy;

use App\Enums\DiscountType;

/**
 * Children policy of a trip, package, accommodation or room: who counts as a child and the price per age range.
 */
final readonly class ChildPolicyData
{
    /**
     * @param  array<string, string|null>  $notes
     * @param  list<array{min_age: int, max_age: int, child_position: int|null, discount_type: DiscountType, discount_value: float|null, sort: int}>  $bands
     */
    public function __construct(
        public bool $childrenAllowed,
        public ?int $minChildAge,
        public int $adultFromAge,
        public ?int $maxDiscountedChildren,
        public array $notes,
        public array $bands,
    ) {}

    /**
     * @param  array<string, mixed>  $data
     */
    public static function fromArray(array $data): self
    {
        $bands = array_values(array_map(fn (array $band, int $index): array => [
            'min_age' => (int) $band['min_age'],
            'max_age' => (int) $band['max_age'],
            'child_position' => filled($band['child_position'] ?? null) ? (int) $band['child_position'] : null,
            'discount_type' => DiscountType::from($band['discount_type']),
            'discount_value' => DiscountType::from($band['discount_type']) === DiscountType::Free || ! filled($band['discount_value'] ?? null) ? null : (float) $band['discount_value'],
            'sort' => $index,
        ], $data['bands'] ?? [], array_keys($data['bands'] ?? [])));
        usort($bands, fn (array $a, array $b): int => [$a['child_position'] ?? 0, $a['min_age']] <=> [$b['child_position'] ?? 0, $b['min_age']]);

        return new self(
            childrenAllowed: (bool) ($data['children_allowed'] ?? true),
            minChildAge: filled($data['min_child_age'] ?? null) ? (int) $data['min_child_age'] : null,
            adultFromAge: (int) $data['adult_from_age'],
            maxDiscountedChildren: filled($data['max_discounted_children'] ?? null) ? (int) $data['max_discounted_children'] : null,
            notes: array_filter((array) ($data['notes'] ?? []), fn ($value): bool => filled($value)),
            bands: $bands,
        );
    }

    /**
     * @return array<string, mixed>
     */
    public function policyAttributes(): array
    {
        return [
            'children_allowed' => $this->childrenAllowed,
            'min_child_age' => $this->minChildAge,
            'adult_from_age' => $this->adultFromAge,
            'max_discounted_children' => $this->maxDiscountedChildren,
            'notes' => $this->notes === [] ? null : $this->notes,
        ];
    }
}
