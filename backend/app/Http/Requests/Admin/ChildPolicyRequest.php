<?php

namespace App\Http\Requests\Admin;

use App\DTOs\ChildPolicy\ChildPolicyData;
use App\Enums\DiscountType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Children policy editor (trips, Nile trips, packages, accommodations, rooms): age ranges must not overlap and must
 * end before the age children pay as adults.
 */
class ChildPolicyRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->can('manage-prices');
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'children_allowed' => $this->boolean('children_allowed'),
            // Contracts write "0 to 3.99": a child is 3 until the fourth birthday, so the whole years are what counts.
            'bands' => array_map(fn ($band): array => [
                ...(array) $band,
                ...array_map(fn ($age) => is_numeric($age) ? (int) floor((float) $age) : $age, array_intersect_key((array) $band, ['min_age' => 0, 'max_age' => 0])),
            ], array_values($this->input('bands', []))),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'children_allowed' => ['boolean'],
            'min_child_age' => ['nullable', 'integer', 'min:0', 'max:17'],
            'adult_from_age' => ['required', 'integer', 'min:1', 'max:18'],
            'max_discounted_children' => ['nullable', 'integer', 'min:0', 'max:20'],
            'notes' => ['nullable', 'array'],
            'notes.*' => ['nullable', 'string', 'max:1000'],
            'bands' => ['array', 'max:10'],
            'bands.*.min_age' => ['required', 'integer', 'min:0', 'max:17'],
            'bands.*.max_age' => ['required', 'integer', 'min:0', 'max:17', 'gte:bands.*.min_age'],
            'bands.*.child_position' => ['nullable', 'integer', 'min:1', 'max:4'],
            'bands.*.discount_type' => ['required', Rule::enum(DiscountType::class)],
            'bands.*.discount_value' => ['nullable', 'numeric', 'min:0', 'max:999999'],
        ];
    }

    /**
     * @return array<int, \Closure(Validator): void>
     */
    public function after(): array
    {
        return [function (Validator $validator): void {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }

            $adultFrom = (int) $this->input('adult_from_age');
            $bands = collect($this->input('bands', []))->map(fn (array $band, int $index): array => [...$band, 'index' => $index]);

            foreach ($bands as $band) {
                $type = DiscountType::from($band['discount_type']);

                if ($type !== DiscountType::Free && ! filled($band['discount_value'] ?? null)) {
                    $validator->errors()->add("bands.{$band['index']}.discount_value", 'Enter the price or discount of this age range.');
                }

                if ($type === DiscountType::Percent && (float) ($band['discount_value'] ?? 0) > 100) {
                    $validator->errors()->add("bands.{$band['index']}.discount_value", 'A percentage cannot be over 100.');
                }

                if ((int) $band['max_age'] >= $adultFrom) {
                    $validator->errors()->add("bands.{$band['index']}.max_age", "Children from {$adultFrom} pay as adults: end this range at ".($adultFrom - 1).' at most.');
                }

                // Ranges may overlap only when they are for different child numbers (a numbered range wins over "every child").
                $clash = $bands->first(fn (array $other): bool => $other['index'] < $band['index']
                    && (string) ($other['child_position'] ?? '') === (string) ($band['child_position'] ?? '')
                    && (int) $band['min_age'] <= (int) $other['max_age'] && (int) $other['min_age'] <= (int) $band['max_age']);

                if ($clash !== null) {
                    $validator->errors()->add("bands.{$band['index']}.min_age", "Ages {$band['min_age']}-{$band['max_age']} overlap the range {$clash['min_age']}-{$clash['max_age']} for the same child.");
                }
            }
        }];
    }

    public function toData(): ChildPolicyData
    {
        return ChildPolicyData::fromArray($this->validated());
    }
}
