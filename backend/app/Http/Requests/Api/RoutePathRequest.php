<?php

namespace App\Http\Requests\Api;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class RoutePathRequest extends FormRequest
{
    public const MAX_POINTS = 12;

    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        // "lat,lng;lat,lng;…"
        return ['points' => ['required', 'string', 'max:600', 'regex:/^-?\d{1,2}(\.\d+)?,-?\d{1,3}(\.\d+)?(;-?\d{1,2}(\.\d+)?,-?\d{1,3}(\.\d+)?)+$/']];
    }

    /**
     * @return array<int, \Closure(Validator): void>
     */
    public function after(): array
    {
        return [function (Validator $validator): void {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }

            $points = $this->points();

            if (count($points) > self::MAX_POINTS) {
                $validator->errors()->add('points', 'At most '.self::MAX_POINTS.' points.');
            }

            foreach ($points as [$lat, $lng]) {
                if (abs($lat) > 90 || abs($lng) > 180) {
                    $validator->errors()->add('points', 'Coordinates out of range.');
                    break;
                }
            }
        }];
    }

    /**
     * @return list<array{0: float, 1: float}>
     */
    public function points(): array
    {
        return array_map(function (string $pair): array {
            [$lat, $lng] = explode(',', $pair);

            return [(float) $lat, (float) $lng];
        }, explode(';', (string) $this->input('points')));
    }
}
