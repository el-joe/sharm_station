<?php

namespace App\Http\Controllers\Admin;

use App\DTOs\HomeContent\OfferData;
use App\Enums\OfferTheme;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\OfferRequest;
use App\Models\Offer;
use App\Services\HomeContentService;
use App\Services\MediaService;
use Illuminate\Http\RedirectResponse;
use Illuminate\View\View;

class OfferController extends Controller
{
    public function __construct(private readonly HomeContentService $home, private readonly MediaService $media) {}

    public function index(): View
    {
        return view('admin.offers.index', ['offers' => $this->home->offers()]);
    }

    public function create(): View
    {
        return view('admin.offers.form', ['offer' => new Offer(['is_active' => true, 'theme' => OfferTheme::Ocean])]);
    }

    public function store(OfferRequest $request): RedirectResponse
    {
        $offer = $this->home->createOffer(OfferData::fromRequest($request));
        $this->media->syncImage($request, $offer, 'image', 'offers');
        $this->home->refreshWebsite();

        return redirect()->route('admin.content.offers.index')->with('success', 'Offer created.');
    }

    public function edit(Offer $offer): View
    {
        return view('admin.offers.form', ['offer' => $offer]);
    }

    public function update(OfferRequest $request, Offer $offer): RedirectResponse
    {
        $this->home->updateOffer($offer, OfferData::fromRequest($request));
        $this->media->syncImage($request, $offer, 'image', 'offers');
        $this->home->refreshWebsite();

        return redirect()->route('admin.content.offers.index')->with('success', 'Offer saved.');
    }

    public function destroy(Offer $offer): RedirectResponse
    {
        $image = $offer->image;
        $this->home->deleteOffer($offer);
        $this->media->delete($image);

        return redirect()->route('admin.content.offers.index')->with('success', 'Offer deleted.');
    }
}
