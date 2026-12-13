<?php

namespace App\Http\Requests\Admin;

use App\Enums\AddonPricingBasis;
use App\Enums\BookingType;
use App\Services\MediaService;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class AddonRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->can('manage-prices');
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'required' => $this->boolean('required'),
            'is_active' => $this->boolean('is_active'),
            'booking_types' => $this->input('booking_types', []),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            ...MediaService::rules('image'),
            'name' => ['required', 'array'],
            'name.en' => ['required', 'string', 'max:120'],
            'name.it' => ['nullable', 'string', 'max:120'],
            'description' => ['nullable', 'array'],
            'description.*' => ['nullable', 'string', 'max:2000'],
            'price' => ['required', 'numeric', 'min:0'],
            'child_price' => ['nullable', 'numeric', 'min:0', 'required_with:child_max_age'],
            'child_max_age' => ['nullable', 'integer', 'min:0', 'max:17', 'required_with:child_price'],
            'child_free_max_age' => ['nullable', 'integer', 'min:0', 'max:17'],
            'pricing_basis' => ['required', Rule::enum(AddonPricingBasis::class)],
            'required' => ['boolean'],
            'max_quantity' => ['required', 'integer', 'min:1', 'max:999'],
            'booking_types' => ['array'],
            'booking_types.*' => [Rule::enum(BookingType::class)],
            'is_active' => ['boolean'],
        ];
    }

    /**
     * @return list<callable>
     */
    public function after(): array
    {
        return [function (Validator $validator): void {
            $free = $this->input('child_free_max_age');
            $paid = $this->input('child_max_age');
            if (is_numeric($free) && is_numeric($paid) && (int) $paid <= (int) $free) {
                $validator->errors()->add('child_max_age', 'The child price age must be above the free age.');
            }
        }];
    }
}
