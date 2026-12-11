<?php

namespace App\Services;

use App\DTOs\HomeContent\HeroSlideData;
use App\DTOs\HomeContent\OfferData;
use App\Models\HeroSlide;
use App\Models\Offer;
use App\Repositories\Contracts\HeroSlideRepositoryInterface;
use App\Repositories\Contracts\OfferRepositoryInterface;
use App\Services\Content\WebsiteRevalidator;
use Illuminate\Database\Eloquent\Collection;

/**
 * Home page blocks edited in the admin: the hero slider photos and the "Offers for you" cards.
 * Every change asks the website to refresh its cached home page.
 */
class HomeContentService
{
    public function __construct(
        private readonly HeroSlideRepositoryInterface $slides,
        private readonly OfferRepositoryInterface $offers,
        private readonly WebsiteRevalidator $website,
    ) {}

    /**
     * @return Collection<int, HeroSlide>
     */
    public function slides(bool $activeOnly = false): Collection
    {
        return $this->slides->ordered($activeOnly);
    }

    public function createSlide(HeroSlideData $data): HeroSlide
    {
        $slide = $this->slides->create([...$data->toAttributes(), 'sort' => $data->sort ?? $this->slides->nextSort()]);
        $this->refreshWebsite();

        return $slide;
    }

    public function updateSlide(HeroSlide $slide, HeroSlideData $data): HeroSlide
    {
        $slide = $this->slides->update($slide, $data->toAttributes());
        $this->refreshWebsite();

        return $slide;
    }

    public function deleteSlide(HeroSlide $slide): void
    {
        $this->slides->delete($slide);
        $this->refreshWebsite();
    }

    /**
     * @param  list<int>  $ids
     */
    public function reorderSlides(array $ids): void
    {
        $this->slides->reorder($ids);
        $this->refreshWebsite();
    }

    /**
     * @return Collection<int, Offer>
     */
    public function offers(): Collection
    {
        return $this->offers->ordered();
    }

    /**
     * @return Collection<int, Offer>
     */
    public function liveOffers(): Collection
    {
        return $this->offers->live();
    }

    public function createOffer(OfferData $data): Offer
    {
        $offer = $this->offers->create([...$data->toAttributes(), 'sort' => $data->sort ?? $this->offers->nextSort()]);
        $this->refreshWebsite();

        return $offer;
    }

    public function updateOffer(Offer $offer, OfferData $data): Offer
    {
        $offer = $this->offers->update($offer, $data->toAttributes());
        $this->refreshWebsite();

        return $offer;
    }

    public function deleteOffer(Offer $offer): void
    {
        $this->offers->delete($offer);
        $this->refreshWebsite();
    }

    /** Called after an image upload too, which happens outside create/update. */
    public function refreshWebsite(): void
    {
        $this->website->revalidate(WebsiteRevalidator::homeTags());
    }
}
