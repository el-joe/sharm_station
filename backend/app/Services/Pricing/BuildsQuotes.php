<?php

namespace App\Services\Pricing;

use App\DTOs\Pricing\AddonSelectionData;
use App\DTOs\Pricing\CommissionData;
use App\DTOs\Pricing\QuoteLineData;
use App\DTOs\Pricing\QuoteRequestData;
use App\DTOs\Pricing\QuoteResultData;
use App\Enums\AddonPricingBasis;
use App\Enums\CommissionCategory;
use App\Enums\PriceRule;
use App\Enums\ServiceType;
use App\Models\Addon;
use App\Models\NationalityGroup;
use App\Models\Partner;
use App\Services\SettingsService;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Support\Collection;

/**
 * Shared line, error and totals handling for the pricing engines.
 *
 * Requires $commissions (CommissionResolver), $nationalities (NationalityService) and $currencies (CurrencyService)
 * on the using class.
 */
trait BuildsQuotes
{
    /**
     * @var array<string, list<string>>
     */
    private array $errors = [];

    private bool $partnerQuote = false;

    private ?CommissionData $commission = null;

    private ?NationalityGroup $nationalityGroup = null;

    private ?string $nationalityCode = null;

    private function resetErrors(): void
    {
        $this->errors = [];
    }

    private function addError(string $field, string $message): void
    {
        if (! in_array($message, $this->errors[$field] ?? [], true)) {
            $this->errors[$field][] = $message;
        }
    }

    /**
     * Partners book at most this many rooms per night in one booking; larger groups contact the agency.
     */
    public const PARTNER_MAX_ROOMS = 10;

    private function limitPartnerRooms(int $rooms, string $field): void
    {
        if (! $this->partnerQuote || $rooms <= self::PARTNER_MAX_ROOMS) {
            return;
        }

        $settings = app(SettingsService::class);
        $this->addError($field, __('allocation.partner_max_rooms', [
            'max' => self::PARTNER_MAX_ROOMS,
            'email' => (string) $settings->get('site.email', config('mail.from.address')),
            'whatsapp' => (string) $settings->get('site.whatsapp', ''),
        ]));
    }

    /**
     * Release period (supplier contracts): partners book at least this many hours before the day of arrival; later
     * requests go through the agency. Whole days count from today, as hotel contracts do.
     */
    private function checkPartnerRelease(?int $releaseHours, CarbonInterface $start, string $field): void
    {
        if (! $this->partnerQuote || ! $releaseHours) {
            return;
        }

        $wholeDays = $releaseHours % 24 === 0;

        if (($wholeDays ? CarbonImmutable::today() : CarbonImmutable::now())->diffInHours($start, false) < $releaseHours) {
            $settings = app(SettingsService::class);
            $this->addError($field, __($wholeDays ? 'allocation.partner_release' : 'allocation.partner_release_hours', [
                'days' => intdiv($releaseHours, 24),
                'hours' => $releaseHours,
                'email' => (string) $settings->get('site.email', config('mail.from.address')),
                'whatsapp' => (string) $settings->get('site.whatsapp', ''),
            ]));
        }
    }

    private function nullableFloat(float|string|null $value): ?float
    {
        return $value === null ? null : (float) $value;
    }

    /**
     * Starts a quote: partner prices are only computed for partner-panel quotes (CR-15), with the
     * commission of the product's type resolved once (accommodation: null category, 0 %).
     */
    private function beginQuote(?Partner $partner, ?CommissionCategory $category, ?int $nationalityGroupId, ?string $nationalityCode): void
    {
        $this->resetErrors();
        $this->partnerQuote = $partner !== null && $partner->isActive();
        $this->commission = $this->partnerQuote ? $this->commissions->resolve($partner, $category) : null;
        $this->nationalityGroup = $this->nationalities->groupFor(null);

        if ($nationalityGroupId !== null) {
            $this->nationalityGroup = $this->nationalities->groups()->firstWhere('id', $nationalityGroupId) ?? $this->nationalityGroup;
        } elseif ($nationalityCode !== null) {
            $this->nationalityGroup = $this->nationalities->groupFor($nationalityCode);
        }

        $this->nationalityCode = $nationalityCode;
    }

    /**
     * Builds a priced line: customer price rounded per line; on partner quotes the commission
     * percentage is applied to the unit price and to the line total (each rounded to cents).
     *
     * @param  array<string, mixed>  $meta
     */
    private function line(string $type, string $label, int $quantity, float $unitPrice, array $meta = [], bool $commissionable = true): QuoteLineData
    {
        $unitPrice = round($unitPrice, 2);
        $total = round($unitPrice * $quantity, 2);

        if (! $this->partnerQuote) {
            return new QuoteLineData($type, $label, $quantity, $unitPrice, $total, meta: $meta);
        }

        $commission = $commissionable && $this->commission !== null ? $this->commission : CommissionData::none();

        return new QuoteLineData(
            type: $type,
            label: $label,
            quantity: $quantity,
            unitPrice: $unitPrice,
            total: $total,
            partnerUnitPrice: $commission->apply($unitPrice),
            partnerTotal: $commission->apply($total),
            commissionPercent: $commission->percent,
            meta: $meta,
        );
    }

    /**
     * @param  list<QuoteLineData>  $lines
     * @param  array<string, mixed>  $context
     */
    private function buildResult(ServiceType $serviceType, array $lines, ?string $seasonName, float $depositPercent, string $currency, array $context): QuoteResultData
    {
        $retailTotal = round(array_sum(array_map(fn (QuoteLineData $line): float => $line->total, $lines)), 2);
        $partnerTotal = $this->partnerQuote
            ? round(array_sum(array_map(fn (QuoteLineData $line): float => (float) $line->partnerTotal, $lines)), 2)
            : null;

        $total = $partnerTotal ?? $retailTotal;
        $depositAmount = round($total * $depositPercent / 100, 2);
        $balanceAmount = round($total - $depositAmount, 2);
        $currency = $this->currencies->isSupported($currency) ? strtoupper($currency) : 'EUR';

        return new QuoteResultData(
            serviceType: $serviceType,
            lines: $lines,
            seasonName: $seasonName,
            retailTotal: $retailTotal,
            partnerTotal: $partnerTotal,
            commissionAmount: $partnerTotal !== null ? round($retailTotal - $partnerTotal, 2) : 0.0,
            priceRule: $this->commission?->source ?? PriceRule::None,
            commissionPercent: $this->commission?->percent,
            total: $total,
            depositPercent: $depositPercent,
            depositAmount: $depositAmount,
            balanceAmount: $balanceAmount,
            currency: $currency,
            exchangeRate: $this->currencies->rate($currency),
            converted: [
                'total' => $this->currencies->convert($total, $currency),
                'deposit' => $this->currencies->convert($depositAmount, $currency),
                'balance' => $this->currencies->convert($balanceAmount, $currency),
            ],
            errors: $this->errors,
            context: $context,
            nationality: ['code' => $this->nationalityCode, 'group' => $this->nationalityGroup?->summary()],
        );
    }

    /**
     * Required add-ons are always included; optional ones only when selected.
     *
     * @param  Collection<int, Addon>  $addons
     * @return list<QuoteLineData>
     */
    private function productAddonLines(Collection $addons, QuoteRequestData $request, int $persons, int $unitCount, string $productLabel = 'trip'): array
    {
        $available = $addons->filter(fn (Addon $addon): bool => $addon->is_active)->keyBy('id');

        /** @var array<int, AddonSelectionData> $selected */
        $selected = [];

        foreach ($request->addons as $selection) {
            $addon = $available->get($selection->addonId);

            if ($addon === null) {
                $this->addError('addons', "Add-on #{$selection->addonId} is not available for this {$productLabel}.");

                continue;
            }

            if (! $addon->appliesTo($request->bookingType)) {
                $this->addError('addons', "{$addon->name} is not available for {$request->bookingType->label()} bookings.");

                continue;
            }

            $selected[$addon->id] = $selection;
        }

        $lines = [];

        foreach ($available as $addon) {
            if (! isset($selected[$addon->id]) && ! ($addon->required && $addon->appliesTo($request->bookingType))) {
                continue;
            }

            $requestedQuantity = $selected[$addon->id]->quantity ?? null;

            $quantity = match ($addon->pricing_basis) {
                AddonPricingBasis::PerPerson => $persons,
                AddonPricingBasis::PerBooking => 1,
                AddonPricingBasis::PerUnit => $requestedQuantity ?? max(1, $unitCount),
            };

            if ($addon->pricing_basis === AddonPricingBasis::PerUnit && ($quantity < 1 || $quantity > $addon->max_quantity)) {
                $this->addError('addons', "Choose between 1 and {$addon->max_quantity} × {$addon->name}.");

                continue;
            }

            $meta = ['addon_id' => $addon->id, 'pricing_basis' => $addon->pricing_basis->value, 'required' => $addon->required];

            // Per-person fees with a children policy: each age band (free / child rate) gets its own line, everyone else the adult price.
            if ($addon->pricing_basis === AddonPricingBasis::PerPerson) {
                /** @var array<string, int> $bands */
                $bands = [];
                foreach ($request->childAges as $age) {
                    $price = $addon->childPriceFor($age);
                    if ($price !== null) {
                        $bands[(string) $price] = ($bands[(string) $price] ?? 0) + 1;
                    }
                }

                if ($bands !== []) {
                    $adults = $quantity - array_sum($bands);
                    if ($adults > 0) {
                        $lines[] = $this->line(QuoteLineData::TYPE_ADDON, (string) $addon->name, $adults, (float) $addon->price, $meta);
                    }
                    foreach ($bands as $price => $count) {
                        $label = (float) $price === 0.0 ? __('pricing.addon_child_free', ['name' => $addon->name]) : __('pricing.addon_child', ['name' => $addon->name, 'age' => $addon->child_max_age]);
                        $lines[] = $this->line(QuoteLineData::TYPE_ADDON, $label, $count, (float) $price, [...$meta, 'child_rate' => true]);
                    }

                    continue;
                }
            }

            $lines[] = $this->line(QuoteLineData::TYPE_ADDON, (string) $addon->name, $quantity, (float) $addon->price, $meta);
        }

        return $lines;
    }
}
