<?php

namespace App\Http\Controllers\Admin;

use App\DTOs\HomeContent\HeroSlideData;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\HeroSlideReorderRequest;
use App\Http\Requests\Admin\HeroSlideRequest;
use App\Models\HeroSlide;
use App\Services\HomeContentService;
use App\Services\MediaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\View\View;

class HeroSlideController extends Controller
{
    public function __construct(private readonly HomeContentService $home, private readonly MediaService $media) {}

    public function index(): View
    {
        return view('admin.hero-slides.index', ['slides' => $this->home->slides()]);
    }

    public function create(): View
    {
        return view('admin.hero-slides.form', ['slide' => new HeroSlide(['is_active' => true])]);
    }

    public function store(HeroSlideRequest $request): RedirectResponse
    {
        $slide = $this->home->createSlide(HeroSlideData::fromRequest($request));
        $this->media->syncImage($request, $slide, 'image', 'hero-slides');
        $this->home->refreshWebsite();

        return redirect()->route('admin.content.hero-slides.index')->with('success', 'Slide created.');
    }

    public function edit(HeroSlide $heroSlide): View
    {
        return view('admin.hero-slides.form', ['slide' => $heroSlide]);
    }

    public function update(HeroSlideRequest $request, HeroSlide $heroSlide): RedirectResponse
    {
        $this->home->updateSlide($heroSlide, HeroSlideData::fromRequest($request));
        $this->media->syncImage($request, $heroSlide, 'image', 'hero-slides');
        $this->home->refreshWebsite();

        return redirect()->route('admin.content.hero-slides.index')->with('success', 'Slide saved.');
    }

    public function destroy(HeroSlide $heroSlide): RedirectResponse
    {
        $image = $heroSlide->image;
        $this->home->deleteSlide($heroSlide);
        $this->media->delete($image);

        return redirect()->route('admin.content.hero-slides.index')->with('success', 'Slide deleted.');
    }

    public function reorder(HeroSlideReorderRequest $request): JsonResponse
    {
        $this->home->reorderSlides($request->ids());

        return response()->json(['message' => 'Order saved.']);
    }
}
