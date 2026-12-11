<?php

namespace App\Http\Requests\Admin;

use App\Enums\OfferTheme;
use App\Services\MediaService;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class OfferRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->can('manage-content');
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'is_active' => $this->boolean('is_active'),
            'link' => trim((string) $this->input('link')),
            'badge' => trim((string) $this->input('badge')) ?: null,
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'title' => ['required', 'array'],
            'title.en' => ['required', 'string', 'max:80'],
            'title.it' => ['nullable', 'string', 'max:80'],
            'subtitle' => ['nullable', 'array'],
            'subtitle.*' => ['nullable', 'string', 'max:160'],
            'cta_label' => ['required', 'array'],
            'cta_label.en' => ['required', 'string', 'max:40'],
            'cta_label.it' => ['nullable', 'string', 'max:40'],
            'link' => ['required', 'string', 'max:500', function (string $attribute, string $value, Closure $fail): void {
                // A site path ("/trips", not "//host") or an absolute http(s) URL.
                $path = str_starts_with($value, '/') && ! str_starts_with($value, '//');
                if (! $path && ! (filter_var($value, FILTER_VALIDATE_URL) && preg_match('#^https?://#i', $value))) {
                    $fail('The link must be a site path such as /trips or a full https:// URL.');
                }
            }],
            'theme' => ['required', Rule::in(OfferTheme::values())],
            'badge' => ['nullable', 'string', 'max:12'],
            ...MediaService::rules('image'),
            'starts_on' => ['nullable', 'date'],
            'ends_on' => ['nullable', 'date', 'after_or_equal:starts_on'],
            'sort' => ['nullable', 'integer', 'min:0', 'max:65535'],
            'is_active' => ['boolean'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return ['title.en' => 'title (English)', 'cta_label.en' => 'button label (English)', 'image_file' => 'artwork', 'badge' => 'discount sticker'];
    }
}
