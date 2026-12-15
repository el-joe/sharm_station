<?php

namespace App\Http\Requests\Admin;

use App\Models\Review;
use Illuminate\Database\Eloquent\Relations\Relation;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * A guest review entered or edited by staff, for any trip, package, accommodation or transfer ("type:id").
 */
class ReviewRequest extends FormRequest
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
            'product' => ['required', 'string', 'regex:/^[a-z_]+:\d+$/'],
            'author_name' => ['required', 'string', 'max:80'],
            'author_country' => ['nullable', 'string', 'max:80'],
            'rating' => ['required', 'integer', 'min:1', 'max:5'],
            'title' => ['nullable', 'string', 'max:120'],
            'body' => ['required', 'string', 'max:2000'],
            'locale' => ['required', Rule::in(['en', 'it'])],
            'status' => ['required', Rule::in(array_keys(Review::STATUSES))],
            'travelled_on' => ['nullable', 'date'],
        ];
    }

    /**
     * @return array<int, \Closure(Validator): void>
     */
    public function after(): array
    {
        return [function (Validator $validator): void {
            [$type, $id] = array_pad(explode(':', (string) $this->input('product')), 2, null);
            $class = isset(Review::REVIEWABLE_TYPES[$type]) ? Relation::getMorphedModel($type) : null;

            if ($class === null || ! $class::query()->whereKey($id)->exists()) {
                $validator->errors()->add('product', 'Choose a trip, package, accommodation or transfer.');
            }
        }];
    }

    /**
     * @return array<string, mixed>
     */
    public function reviewAttributes(): array
    {
        [$type, $id] = explode(':', (string) $this->validated('product'));

        return [
            ...$this->safe()->except('product'),
            'reviewable_type' => $type,
            'reviewable_id' => (int) $id,
        ];
    }
}
