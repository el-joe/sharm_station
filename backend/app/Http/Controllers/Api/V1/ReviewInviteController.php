<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Requests\Api\ReviewInviteRequest;
use App\Models\Booking;
use App\Models\Building;
use App\Services\BookingService;
use App\Services\ReviewInviteService;
use App\Services\ReviewService;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\App;

/**
 * Public review page of a booking, reached from its QR code. Shows the product and the date only, never who booked.
 */
class ReviewInviteController extends ApiController
{
    public function __construct(
        private readonly BookingService $bookings,
        private readonly ReviewInviteService $invites,
        private readonly ReviewService $reviews,
    ) {}

    public function show(string $reference, string $code): JsonResponse
    {
        $booking = $this->booking($reference, $code);
        $product = $this->reviews->reviewableOf($booking);
        $state = $this->invites->state($booking);

        return response()->json(['data' => [
            'state' => $product === null ? 'unavailable' : $state['state'],
            'opens_on' => $state['opens_on'],
            'product' => $product === null ? null : [
                'type' => $product->getMorphClass(),
                'slug' => $product->getAttribute('slug'),
                'title' => (string) ($product->getAttribute('title') ?? $product->getAttribute('name')),
                'cover_image' => $product->getAttribute('cover_image'),
                'destination_slug' => $product instanceof Building ? $product->destination?->slug : null,
            ],
        ]]);
    }

    public function store(ReviewInviteRequest $request, string $reference, string $code): JsonResponse
    {
        $review = $this->reviews->submitFromInvite($this->booking($reference, $code), $request->validated(), App::getLocale());

        return response()->json(['data' => ['status' => $review->status]], 201);
    }

    private function booking(string $reference, string $code): Booking
    {
        $booking = $this->bookings->findByReference($reference);
        abort_if($booking === null || ! $this->invites->matches($booking, $code), 404, 'This review link is not valid.');

        return $booking;
    }
}
