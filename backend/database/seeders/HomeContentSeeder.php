<?php

namespace Database\Seeders;

use App\Enums\OfferTheme;
use App\Models\HeroSlide;
use App\Models\Offer;
use Illuminate\Database\Seeder;

/** Home page hero slider photos and "Offers for you" cards (images live in the website's public/images). */
class HomeContentSeeder extends Seeder
{
    public function run(): void
    {
        $slides = [
            ['/images/hero/slide-1.webp', 'Infinity pool at a Sharm El Sheikh resort at sunset', 'Piscina a sfioro in un resort di Sharm al tramonto'],
            ['/images/hero/slide-2.webp', 'Camel caravan in front of the Giza pyramids', 'Carovana di cammelli davanti alle piramidi di Giza'],
            ['/images/hero/slide-3.webp', 'Hot-air balloons over the Nile at Luxor', 'Mongolfiere sul Nilo a Luxor'],
        ];

        foreach ($slides as $sort => [$image, $en, $it]) {
            HeroSlide::query()->updateOrCreate(['image' => $image], ['alt' => ['en' => $en, 'it' => $it], 'sort' => $sort, 'is_active' => true]);
        }

        $offers = [
            [
                'title' => ['en' => 'Exclusive offers', 'it' => 'Offerte esclusive'],
                'subtitle' => ['en' => 'Up to 30% off selected trips and tours this season.', 'it' => 'Fino al 30% di sconto su escursioni e tour selezionati.'],
                'cta_label' => ['en' => 'Explore deals', 'it' => 'Scopri le offerte'],
                'link' => '/trips', 'theme' => OfferTheme::Ocean, 'badge' => '30%', 'image' => null,
            ],
            [
                'title' => ['en' => 'Nile cruises', 'it' => 'Crociere sul Nilo'],
                'subtitle' => ['en' => 'Luxor to Aswan with all meals on board.', 'it' => 'Da Luxor ad Assuan con tutti i pasti a bordo.'],
                'cta_label' => ['en' => 'Book now', 'it' => 'Prenota ora'],
                'link' => '/nile', 'theme' => OfferTheme::Navy, 'badge' => null, 'image' => '/images/offers/nile-cruise.webp',
            ],
            [
                'title' => ['en' => 'Pyramids day trips', 'it' => 'Escursioni alle Piramidi'],
                'subtitle' => ['en' => 'Giza, the Sphinx and the Egyptian Museum.', 'it' => 'Giza, la Sfinge e il Museo Egizio.'],
                'cta_label' => ['en' => 'View trips', 'it' => 'Vedi le escursioni'],
                'link' => '/destinations/cairo', 'theme' => OfferTheme::Sunset, 'badge' => null, 'image' => '/images/offers/sphinx.webp',
            ],
        ];

        foreach ($offers as $sort => $offer) {
            Offer::query()->updateOrCreate(['link' => $offer['link']], [...$offer, 'sort' => $sort, 'is_active' => true]);
        }
    }
}
