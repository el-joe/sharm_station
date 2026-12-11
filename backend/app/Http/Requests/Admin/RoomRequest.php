<?php

namespace App\Http\Requests\Admin;

use App\Enums\RoomPricingMode;
use App\Enums\RoomStatus;
use App\Enums\RoomType;
use App\Models\Room;
use App\Services\MediaService;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Room editor (SRS 6.2). Editors cannot change prices: stored values are kept.
 */
class RoomRequest extends FormRequest
{
    /**
     * @var list<string>
     */
    public const PRICE_FIELDS = ['pricing_mode', 'base_price', 'extra_bed_price', 'max_extra_beds', 'cot_price', 'max_cots'];

    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'amenities' => $this->input('amenities', []),
            'max_extra_beds' => $this->input('max_extra_beds') ?? 0,
            'max_cots' => $this->input('max_cots') ?? 0,
            'units' => $this->input('units') ?? $this->route('room')?->units ?? 1,
        ]);

        if ($this->user()?->can('manage-prices')) {
            return;
        }

        $room = $this->route('room');
        $locked = [];

        foreach (self::PRICE_FIELDS as $field) {
            $value = $room instanceof Room ? $room->getAttribute($field) : null;
            $locked[$field] = $value instanceof \BackedEnum ? $value->value : $value;
        }

        $locked['pricing_mode'] ??= RoomPricingMode::PerRoom->value;
        $locked['base_price'] ??= 0;
        $locked['max_extra_beds'] ??= 0;
        $locked['max_cots'] ??= 0;
        $this->merge($locked);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            ...MediaService::rules('cover_image'),
            ...MediaService::galleryRules(),
            'building_id' => ['required', 'integer', 'exists:buildings,id'],
            'name' => ['required', 'array'],
            'name.en' => ['required', 'string', 'max:160'],
            'name.it' => ['nullable', 'string', 'max:160'],
            'number' => ['nullable', 'string', 'max:20'],
            'room_type' => ['required', Rule::enum(RoomType::class)],
            'status' => ['required', Rule::enum(RoomStatus::class)],
            'max_adults' => ['required', 'integer', 'min:1', 'max:20'],
            'max_children' => ['required', 'integer', 'min:0', 'max:20'],
            'max_total' => ['required', 'integer', 'min:1', 'max:30', 'gte:max_adults'],
            'units' => ['required', 'integer', 'min:1', 'max:500'],
            'beds' => ['nullable', 'array'],
            'beds.*' => ['nullable', 'string', 'max:120'],
            'view' => ['nullable', 'array'],
            'view.*' => ['nullable', 'string', 'max:120'],
            'size_m2' => ['nullable', 'integer', 'min:1', 'max:2000'],
            'description' => ['nullable', 'array'],
            'description.*' => ['nullable', 'string', 'max:10000'],
            'amenities' => ['array'],
            'amenities.*' => ['string', 'max:60'],
            'pricing_mode' => ['required', Rule::enum(RoomPricingMode::class)],
            'base_price' => ['required', 'numeric', 'min:0'],
            'extra_bed_price' => ['nullable', 'numeric', 'min:0', 'required_unless:max_extra_beds,0'],
            'max_extra_beds' => ['required', 'integer', 'min:0', 'max:5'],
            'cot_price' => ['nullable', 'numeric', 'min:0', 'required_unless:max_cots,0'],
            'max_cots' => ['required', 'integer', 'min:0', 'max:5'],
            'min_nights' => ['required', 'integer', 'min:1', 'max:365'],
            'max_nights' => ['nullable', 'integer', 'gte:min_nights', 'max:365'],
            'sort' => ['nullable', 'integer', 'min:0'],
            'meal_plans' => ['nullable', 'array'],
            'meal_plans.*.offered' => ['nullable', 'boolean'],
            'meal_plans.*.adult_price' => ['nullable', 'numeric', 'min:0', 'max:10000'],
            'meal_plans.*.child_price' => ['nullable', 'numeric', 'min:0', 'max:10000'],
            'meal_plan_default' => ['nullable', 'integer'],
        ];
    }

    /**
     * The included plan must be one of the offered plans, and a room offering plans needs one included plan.
     *
     * @return list<\Closure>
     */
    public function after(): array
    {
        return [function (Validator $validator): void {
            $offered = array_keys($this->mealPlans());
            $default = $this->input('meal_plan_default');
            if ($offered !== [] && ! in_array((int) $default, $offered, true)) {
                $validator->errors()->add('meal_plan_default', 'Choose which offered meal plan is included in the room price.');
            }
        }];
    }

    /**
     * Offered meal plans keyed by meal plan id: {adult_price, child_price, is_default}.
     *
     * @return array<int, array{adult_price: float, child_price: float, is_default: bool}>
     */
    public function mealPlans(): array
    {
        $default = (int) $this->input('meal_plan_default');
        $plans = [];
        foreach ((array) $this->input('meal_plans', []) as $id => $plan) {
            if (! filter_var($plan['offered'] ?? false, FILTER_VALIDATE_BOOLEAN)) {
                continue;
            }
            $plans[(int) $id] = [
                'adult_price' => (float) ($plan['adult_price'] ?? 0),
                'child_price' => (float) ($plan['child_price'] ?? 0),
                'is_default' => (int) $id === $default,
            ];
        }

        return $plans;
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'max_total.gte' => 'The total capacity must be at least the maximum adults.',
            'extra_bed_price.required_unless' => 'Enter the extra bed price (0 for free) when extra beds are allowed.',
            'cot_price.required_unless' => 'Enter the cot price (0 for free) when cots are allowed.',
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function payload(): array
    {
        // Uploads are applied by MediaService after the save.
        $data = $this->safe()->except(['cover_image_file', 'remove_cover_image', 'meal_plans', 'meal_plan_default', ...MediaService::galleryKeys()]);

        foreach (['beds', 'view', 'description'] as $field) {
            $data[$field] = array_filter($data[$field] ?? [], fn ($value): bool => filled($value)) ?: null;
        }

        return $data;
    }
}
