<?php

namespace Database\Factories;

use App\Enums\OfferTheme;
use App\Models\Offer;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Offer>
 */
class OfferFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'title' => ['en' => fake()->words(2, true), 'it' => fake()->words(2, true)],
            'subtitle' => ['en' => fake()->sentence(), 'it' => fake()->sentence()],
            'cta_label' => ['en' => 'Book now', 'it' => 'Prenota ora'],
            'link' => '/trips',
            'theme' => OfferTheme::Ocean,
            'badge' => null,
            'image' => null,
            'sort' => 0,
            'is_active' => true,
        ];
    }
}
