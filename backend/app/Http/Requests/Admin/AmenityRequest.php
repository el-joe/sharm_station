<?php

namespace App\Http\Requests\Admin;

use App\Models\Amenity;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class AmenityRequest extends FormRequest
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
            'name.en' => ['required', 'string', 'max:60'],
            'name.it' => ['nullable', 'string', 'max:60'],
            'icon' => ['required', Rule::in(array_keys(Amenity::ICONS))],
            'category' => ['required', Rule::in(array_keys(Amenity::CATEGORIES))],
            'is_featured' => ['boolean'],
            'sort' => ['nullable', 'integer', 'min:0', 'max:999'],
            'is_active' => ['boolean'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return ['name.en' => 'name'];
    }
}
