<?php

namespace Database\Factories;

use App\Models\HeroSlide;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<HeroSlide>
 */
class HeroSlideFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'image' => '/images/hero/slide-1.webp',
            'alt' => ['en' => fake()->sentence(4), 'it' => fake()->sentence(4)],
            'sort' => 0,
            'is_active' => true,
        ];
    }
}
