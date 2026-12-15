<?php

namespace App\Http\Resources\V1;

use App\DTOs\Pricing\QuoteResultData;
use App\Services\Notifications\NotificationContextFactory;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Quote payload; partner lines and totals are only present on partner-panel quotes.
 *
 * @property QuoteResultData $resource
 */
class QuoteResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        // Only partner-panel quotes carry partner prices; public quotes never do (CR-15).
        $quote = $this->resource->toArray(includePartner: $this->resource->isPartnerQuote());

        if ($this->resource->isPartnerQuote()) {
            $serviceDate = $quote['travel_date'] ?? $quote['check_in'] ?? null;
            $quote['balance_due_on'] = $this->resource->balanceAmount > 0
                ? app(NotificationContextFactory::class)->balanceDueFor($serviceDate !== null ? CarbonImmutable::parse($serviceDate) : null, $request->attributes->get('active_partner'))?->toDateString()
                : null;
        }

        return $quote;
    }
}
