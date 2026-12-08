<?php

namespace App\Enums;

use App\Enums\Concerns\HasOptions;

/** Highlight badge on the top-left of a property card's photo (Accommodation listing). */
enum BuildingCardBadge: string
{
    use HasOptions;

    case BestSeller = 'best_seller';
    case Popular = 'popular';
    case GreatValue = 'great_value';

    public function label(): string
    {
        return match ($this) {
            self::BestSeller => 'Best seller',
            self::Popular => 'Popular',
            self::GreatValue => 'Great value',
        };
    }
}
