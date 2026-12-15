<?php

namespace App\Services;

use App\Enums\BookingStatus;
use App\Models\Booking;
use App\Models\Review;
use App\Models\Room;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Validation\ValidationException;

/**
 * Guest reviews: clients review their completed booking (pending until staff approve it), staff add and moderate reviews
 * of any product. Product pages show the approved ones.
 */
class ReviewService
{
    /**
     * @param  array{rating: int, title?: string|null, body: string, author_name?: string|null, author_country?: string|null}  $data
     */
    public function submitForBooking(Booking $booking, ?User $user, array $data, string $locale): Review
    {
        if ($booking->status !== BookingStatus::Completed) {
            throw ValidationException::withMessages(['rating' => __('You can review this booking once the service is completed.')]);
        }

        if (Review::query()->where('booking_id', $booking->id)->exists()) {
            throw ValidationException::withMessages(['rating' => __('This booking has already been reviewed.')]);
        }

        $product = $this->reviewableOf($booking);

        if ($product === null) {
            throw ValidationException::withMessages(['rating' => __('This booking cannot be reviewed.')]);
        }

        return Review::query()->create([
            'reviewable_type' => $product->getMorphClass(),
            'reviewable_id' => $product->getKey(),
            'booking_id' => $booking->id,
            'user_id' => $user?->id,
            'author_name' => $data['author_name'] ?? $booking->lead_name ?? $user?->name ?? 'Guest',
            'author_country' => $data['author_country'] ?? null,
            'rating' => $data['rating'],
            'title' => $data['title'] ?? null,
            'body' => $data['body'],
            'locale' => $locale,
            'source' => Review::SOURCE_CLIENT,
            'status' => 'pending',
            'travelled_on' => $booking->start_date ?? $booking->check_in,
        ]);
    }

    /**
     * The product a booking reviews: its trip / package / transfer, or the building of the booked room.
     */
    public function reviewableOf(Booking $booking): ?Model
    {
        $bookable = $booking->bookable;

        return $bookable instanceof Room ? $bookable->building : $bookable;
    }

    /**
     * Approved reviews of a product: average, count and the latest ones.
     *
     * @return array{average: float|null, count: int, items: list<array<string, mixed>>}
     */
    public function summary(Model $product, int $limit = 6): array
    {
        $query = Review::query()->approved()->where('reviewable_type', $product->getMorphClass())->where('reviewable_id', $product->getKey());
        $count = (clone $query)->count();

        return [
            'average' => $count > 0 ? round((float) (clone $query)->avg('rating'), 1) : null,
            'count' => $count,
            'items' => $query->latest('id')->limit($limit)->get()->map(fn (Review $review): array => [
                'id' => $review->id,
                'author_name' => $review->author_name,
                'author_country' => $review->author_country,
                'rating' => $review->rating,
                'title' => $review->title,
                'body' => $review->body,
                'locale' => $review->locale,
                'verified' => $review->source === Review::SOURCE_CLIENT,
                'travelled_on' => $review->travelled_on?->toDateString(),
                'created_at' => $review->created_at?->toDateString(),
            ])->all(),
        ];
    }
}
