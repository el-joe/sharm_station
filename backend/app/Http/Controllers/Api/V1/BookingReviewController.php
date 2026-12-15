<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\StoreReviewRequest;
use App\Services\BookingService;
use App\Services\ReviewService;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\App;

/**
 * A client reviews their completed booking (signed in, or with the booking's access token). Staff approve it before it
 * is shown on the product page.
 */
class BookingReviewController extends Controller
{
    public function __construct(
        private readonly BookingService $bookings,
        private readonly ReviewService $reviews,
    ) {}

    public function __invoke(StoreReviewRequest $request, string $reference): JsonResponse
    {
        $booking = $this->bookings->findByReference($reference);
        abort_if($booking === null, 404, 'Booking not found.');
        abort_unless($this->bookings->canView($booking, $request->user('sanctum'), $request->input('token') ?? $request->query('token')), 404, 'Booking not found.');

        $review = $this->reviews->submitForBooking($booking, $request->user('sanctum'), $request->safe()->except('token'), App::getLocale());

        return response()->json(['data' => ['id' => $review->id, 'status' => $review->status]], 201);
    }
}
