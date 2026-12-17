<?php

namespace App\Http\Controllers\Concerns;

use App\DTOs\Pricing\QuoteRequestData;
use App\DTOs\Pricing\QuoteResultData;
use App\Enums\BookingType;
use App\Enums\PriceSource;
use App\Http\Requests\Admin\ChildPolicyRequest;
use App\Http\Requests\Admin\SeasonPricesRequest;
use App\Models\Contracts\Priceable;
use App\Models\Trip;
use App\Services\ChildPolicyService;
use App\Services\PriceMatrixService;
use Closure;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

/**
 * The Pricing tab is part of the product's form: the price matrix ("pricing", JSON) and the children policy are
 * validated and saved together with the product, or not at all.
 */
trait SavesPricing
{
    /**
     * @template T of Priceable&Model
     *
     * @param  Closure(): T  $save
     * @return T
     */
    protected function saveWithPricing(Request $request, Closure $save): Model
    {
        $canPrice = Gate::allows('manage-prices');
        $prices = $canPrice && $request->filled('pricing') ? app(SeasonPricesRequest::class) : null;
        $policy = $canPrice && $request->filled('adult_from_age') ? app(ChildPolicyRequest::class) : null;

        return DB::transaction(function () use ($request, $save, $prices, $policy, $canPrice): Model {
            $product = $save();

            if ($policy !== null) {
                app(ChildPolicyService::class)->save($product, $policy->toData());
            } elseif ($canPrice && $request->has('own_child_policy')) {
                // Rooms: switched back to the policy of their accommodation.
                app(ChildPolicyService::class)->remove($product);
            }

            if ($prices !== null) {
                $newIds = $product instanceof Trip ? $this->newRowIds($request, $product) : [];
                app(PriceMatrixService::class)->save($product, $prices->baseRows($newIds), $prices->rows($newIds));
            }

            return $product;
        });
    }

    /**
     * Price of the form as it is on screen: the save runs without events and is rolled back.
     *
     * @param  Closure(): (Priceable&Model)  $save
     * @param  Closure(Model, QuoteRequestData): QuoteResultData  $quote
     */
    protected function checkPrice(Request $request, Closure $save, Closure $quote): JsonResponse
    {
        $check = $request->validate([
            'check.nationality_group_id' => ['required', 'integer', 'exists:nationality_groups,id'],
            'check.travel_date' => ['required', 'date_format:Y-m-d'],
            'check.booking_type' => ['required', Rule::enum(BookingType::class)],
            'check.adults' => ['required', 'integer', 'min:1', 'max:99'],
            'check.child_ages' => ['nullable', 'regex:/^\s*\d{1,2}(\s*,\s*\d{1,2})*\s*$/', 'max:80'],
            'check.unit' => ['nullable', 'string', 'max:40'],
            'check.units' => ['nullable', 'integer', 'min:1', 'max:99'],
        ], ['check.child_ages.regex' => 'Write the ages of the children with commas, e.g. 4, 8.'], [
            'check.nationality_group_id' => 'nationality', 'check.travel_date' => 'travel date', 'check.adults' => 'number of adults',
        ])['check'];

        DB::beginTransaction();

        try {
            /** @var Priceable&Model $product */
            $product = Model::withoutEvents(fn (): Model => $this->saveWithPricing($request, $save))->fresh();
            $ages = filled($check['child_ages'] ?? null) ? array_map('intval', explode(',', $check['child_ages'])) : [];
            $unit = $product instanceof Trip ? ($this->newRowIds($request, $product)[$check['unit'] ?? ''] ?? $check['unit'] ?? null) : null;

            $result = $quote($product, QuoteRequestData::fromArray([
                'booking_type' => $check['booking_type'],
                'travel_date' => $check['travel_date'],
                'adults' => $check['adults'],
                'children' => count($ages),
                'child_ages' => $ages,
                'units' => $unit !== null ? [['unit_option_id' => (int) $unit, 'quantity' => (int) ($check['units'] ?? 1)]] : [],
            ], currency: $product->priceCurrency(), nationalityGroupId: (int) $check['nationality_group_id']));
        } finally {
            DB::rollBack();
        }

        $symbol = $result->currency === 'USD' ? '$' : '€';
        $money = fn (float $eur): string => $symbol.number_format($eur * $result->exchangeRate, 2);
        $source = PriceSource::tryFrom((string) ($result->lines[0]->meta['price_source'] ?? ''));
        $period = $result->seasonName !== null && ! in_array($source, [PriceSource::GroupBase, PriceSource::ProductBase], true) ? $result->seasonName : 'All-year';
        $who = in_array($source, [PriceSource::GroupSeason, PriceSource::GroupBase], true) ? $result->nationality['group']['name'] : 'everyone';

        return response()->json([
            'lines' => array_map(fn ($line): array => ['label' => $line->label, 'quantity' => $line->quantity, 'unit' => $money($line->unitPrice), 'total' => $money($line->total)], $result->lines),
            'total' => $money($result->total),
            'deposit' => $money($result->depositAmount),
            'source' => $source !== null ? "{$period} price for {$who}" : $result->seasonName,
            'problems' => collect($result->errors)->flatten()->values(),
        ]);
    }

    /**
     * Matrix keys of rows that had no id yet ("new-{form index}") → the ids they got. Private party sizes are
     * told apart by their first size (they cannot overlap), units by their position.
     *
     * @return array<string, int>
     */
    private function newRowIds(Request $request, Trip $trip): array
    {
        $ids = [];

        foreach (['private_tiers' => ['privateTiers', 'min_people'], 'unit_options' => ['unitOptions', 'sort']] as $input => [$relation, $key]) {
            $saved = $trip->{$relation}()->pluck('id', $key);

            foreach ((array) $request->input($input, []) as $index => $row) {
                if (empty($row['id']) && isset($saved[(int) ($row[$key] ?? 0)])) {
                    $ids["new-{$index}"] = $saved[(int) ($row[$key] ?? 0)];
                }
            }
        }

        $trip->load(['privateTiers', 'unitOptions']);

        return $ids;
    }
}
