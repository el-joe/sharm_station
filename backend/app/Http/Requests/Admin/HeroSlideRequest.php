<?php

namespace App\Http\Requests\Admin;

use App\Models\HeroSlide;
use App\Services\MediaService;
use Illuminate\Foundation\Http\FormRequest;

class HeroSlideRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->can('manage-content');
    }

    protected function prepareForValidation(): void
    {
        $this->merge(['is_active' => $this->boolean('is_active')]);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $slide = $this->route('hero_slide');
        $hasImage = $slide instanceof HeroSlide && filled($slide->image);
        $rules = MediaService::rules('image');
        // A slide is only a photo: one must exist after the save.
        $rules['image_file'] = [$hasImage ? 'nullable' : 'required', ...array_slice($rules['image_file'], 1)];
        $rules['remove_image'] = ['prohibited'];

        return [
            'alt' => ['nullable', 'array'],
            'alt.*' => ['nullable', 'string', 'max:160'],
            ...$rules,
            'sort' => ['nullable', 'integer', 'min:0', 'max:65535'],
            'is_active' => ['boolean'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return ['image_file' => 'photo', 'alt.en' => 'alt text (English)', 'alt.it' => 'alt text (Italian)'];
    }
}
