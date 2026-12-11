<?php

namespace App\Enums;

use App\Enums\Concerns\HasOptions;

/** Background gradient of an "Offers for you" card on the home page. */
enum OfferTheme: string
{
    use HasOptions;

    case Ocean = 'ocean';
    case Navy = 'navy';
    case Sunset = 'sunset';

    public function label(): string
    {
        return match ($this) {
            self::Ocean => 'Ocean blue',
            self::Navy => 'Deep navy',
            self::Sunset => 'Sunset orange',
        };
    }

    /** CSS gradient stops, shared by the admin swatches and the website card. */
    public function colors(): array
    {
        return match ($this) {
            self::Ocean => ['#3b82f6', '#1e3a9e'],
            self::Navy => ['#1a2370', '#070a39'],
            self::Sunset => ['#f59e42', '#c2410c'],
        };
    }
}
