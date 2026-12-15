<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Days a partner has to pay the balance of a deposit booking (empty = the general rule of the settings).
 */
class PartnerPaymentTermsRequest extends FormRequest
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
        return ['balance_due_days' => ['nullable', 'integer', 'min:0', 'max:365']];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return ['balance_due_days' => 'days to pay the balance'];
    }
}
