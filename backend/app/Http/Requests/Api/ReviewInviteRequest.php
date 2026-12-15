<?php

namespace App\Http\Requests\Api;

use Illuminate\Support\Arr;

/**
 * A review sent from a booking's QR code: the customer signs it with their own name.
 */
class ReviewInviteRequest extends StoreReviewRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [...Arr::except(parent::rules(), 'token'), 'author_name' => ['required', 'string', 'min:2', 'max:80']];
    }
}
