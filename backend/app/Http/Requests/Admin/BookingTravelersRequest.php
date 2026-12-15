<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Names, nationality, passport and contact of the travellers of a booking. The party itself (how many, children ages)
 * changes the price and is edited with "Change dates or rooms".
 */
class BookingTravelersRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge(['travelers' => array_map(
            fn (mixed $row): mixed => is_array($row) && is_string($row['nationality'] ?? null) ? [...$row, 'nationality' => strtoupper(trim($row['nationality'])) ?: null] : $row,
            (array) $this->input('travelers', []),
        )]);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'travelers' => ['required', 'array', 'max:100'],
            'travelers.*.id' => ['required', 'integer', 'distinct', Rule::exists('booking_travelers', 'id')->where('booking_id', $this->route('booking')->id)],
            'travelers.*.first_name' => ['required', 'string', 'max:100'],
            'travelers.*.last_name' => ['required', 'string', 'max:100'],
            'travelers.*.nationality' => ['nullable', 'string', 'size:2', Rule::exists('countries', 'code')],
            'travelers.*.passport_number' => ['nullable', 'string', 'max:40'],
            'travelers.*.phone' => ['nullable', 'string', 'max:40'],
            'travelers.*.email' => ['nullable', 'email', 'max:255'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return ['travelers.*.first_name' => 'first name', 'travelers.*.last_name' => 'last name', 'travelers.*.nationality' => 'nationality', 'travelers.*.email' => 'e-mail'];
    }
}
