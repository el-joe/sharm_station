<?php

namespace App\Http\Requests\Api;

use App\Enums\BuildingType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Property listing of the Accommodation page: the /rooms filters plus the building type, applied per room.
 */
class BuildingIndexRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'destination' => ['nullable', 'string', 'max:120'],
            'type' => ['nullable', Rule::enum(BuildingType::class)],
            'stars' => ['nullable', 'integer', 'min:1', 'max:5'],
            'check_in' => ['nullable', 'required_with:check_out', 'date_format:Y-m-d', 'after_or_equal:today'],
            'check_out' => ['nullable', 'required_with:check_in', 'date_format:Y-m-d', 'after:check_in'],
            'guests' => ['nullable', 'integer', 'min:1', 'max:20'],
            'price_min' => ['nullable', 'numeric', 'min:0'],
            'price_max' => ['nullable', 'numeric', 'min:0', Rule::when($this->filled('price_min'), 'gte:price_min')],
            'amenities' => ['nullable', 'array', 'max:20'],
            'amenities.*' => ['string', 'max:60'],
            'rating_min' => ['nullable', 'numeric', 'min:1', 'max:5'],
            'free_cancellation' => ['nullable', 'boolean'],
            'only_available' => ['nullable', 'boolean'],
            'sort' => ['nullable', Rule::in(['recommended', 'price_asc', 'price_desc', 'stars'])],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:24'],
            'page' => ['nullable', 'integer', 'min:1'],
        ];
    }
}
