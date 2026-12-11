<?php

namespace App\Http\Requests\Admin;

use App\Models\MealPlan;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class MealPlanRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge(['code' => strtoupper(trim((string) $this->input('code')))]);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $plan = $this->route('mealPlan');

        return [
            'code' => ['required', 'string', 'max:20', 'regex:/^[A-Z0-9_]+$/', Rule::unique('meal_plans', 'code')->ignore($plan instanceof MealPlan ? $plan->id : null)],
            'name.en' => ['required', 'string', 'max:80'],
            'name.it' => ['nullable', 'string', 'max:80'],
            'description.en' => ['nullable', 'string', 'max:200'],
            'description.it' => ['nullable', 'string', 'max:200'],
            'sort' => ['nullable', 'integer', 'min:0', 'max:999'],
            'is_active' => ['boolean'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return ['name.en' => 'name', 'code' => 'code'];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return ['code.regex' => 'Use capital letters, digits or _ only (e.g. HB).'];
    }

    /**
     * @return array<string, mixed>
     */
    public function payload(): array
    {
        $filled = fn (?array $values): ?array => array_filter($values ?? [], fn (?string $value): bool => filled($value)) ?: null;

        return [
            'code' => $this->validated('code'),
            'name' => $filled($this->validated('name')),
            'description' => $filled($this->validated('description')),
            'sort' => (int) ($this->validated('sort') ?? 0),
            'is_active' => $this->boolean('is_active'),
        ];
    }
}
