<?php

namespace App\Enums;

use App\Enums\Concerns\HasOptions;

enum Currency: string
{
    use HasOptions;

    case Eur = 'EUR';
    case Usd = 'USD';
    case Gbp = 'GBP';
    case Egp = 'EGP';

    /**
     * Currencies an admin can enter product prices in (trips, packages, accommodations): code => label.
     *
     * @return array<string, string>
     */
    public static function productPriceOptions(): array
    {
        return [self::Eur->value => 'Euro (€)', self::Usd->value => 'US dollar ($)'];
    }

    public function label(): string
    {
        return match ($this) {
            self::Eur => 'Euro',
            self::Usd => 'US dollar',
            self::Gbp => 'British pound',
            self::Egp => 'Egyptian pound',
        };
    }
}
