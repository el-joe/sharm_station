<?php

namespace App\Enums;

use App\Enums\Concerns\HasOptions;

/** Highlight ribbon on the bottom-left of a trip card's photo. */
enum TripCardBadge: string
{
    use HasOptions;

    case BestSeller = 'best_seller';
    case Popular = 'popular';

    public function label(): string
    {
        return match ($this) {
            self::BestSeller => 'Best seller',
            self::Popular => 'Popular',
        };
    }
}
