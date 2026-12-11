<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Resources\V1\BookingRecommendationResource;
use App\Services\BookingRecommendationService;
use App\Services\BookingService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class BookingRecommendationController extends ApiController
{
    /**
     * What to book next after this booking. Same access as the booking: ?token=, or the owner, partner or staff.
     */
    public function __invoke(Request $request, string $reference, BookingService $bookings, BookingRecommendationService $recommendations): AnonymousResourceCollection
    {
        $booking = $bookings->findByReference($reference);
        abort_if($booking === null, 404, 'Booking not found.');
        abort_unless($bookings->canView($booking, $request->user('sanctum'), $request->query('token')), 404, 'Booking not found.');

        return BookingRecommendationResource::collection($recommendations->forBooking($booking));
    }
}
