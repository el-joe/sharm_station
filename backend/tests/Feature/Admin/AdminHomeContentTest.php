<?php

use App\Enums\OfferTheme;
use App\Enums\UserRole;
use App\Models\HeroSlide;
use App\Models\Offer;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    $this->withoutVite();
    $this->admin = staffUser(UserRole::Editor);
    Storage::fake('public');
});

test('hero slides are listed, created with a photo, updated and deleted', function () {
    HeroSlide::factory()->create(['alt' => ['en' => 'Pyramids at dawn']]);

    $this->actingAs($this->admin)->get(route('admin.content.hero-slides.index'))->assertOk()->assertSee('Pyramids at dawn')->assertSee('New slide');
    $this->actingAs($this->admin)->get(route('admin.content.hero-slides.create'))->assertOk();

    // The photo is required for a new slide.
    $this->actingAs($this->admin)->post(route('admin.content.hero-slides.store'), ['alt' => ['en' => 'Reef'], 'is_active' => '1'])
        ->assertSessionHasErrors('image_file');

    $this->actingAs($this->admin)->post(route('admin.content.hero-slides.store'), [
        'alt' => ['en' => 'Reef', 'it' => 'Barriera'], 'is_active' => '1', 'image_file' => UploadedFile::fake()->image('reef.jpg', 1920, 1080),
    ])->assertSessionHasNoErrors()->assertRedirect(route('admin.content.hero-slides.index'));

    $slide = HeroSlide::query()->latest('id')->firstOrFail();
    expect($slide->sort)->toBe(1)->and($slide->image)->toStartWith('/storage/hero-slides/')->and($slide->getTranslations('alt'))->toBe(['en' => 'Reef', 'it' => 'Barriera']);
    Storage::disk('public')->assertExists(substr($slide->image, strlen('/storage/')));

    // Editing keeps the photo when no new file is sent.
    $this->actingAs($this->admin)->put(route('admin.content.hero-slides.update', $slide), ['alt' => ['en' => 'Coral reef'], 'sort' => 5, 'is_active' => '0'])
        ->assertSessionHasNoErrors();
    expect($slide->fresh())->alt->toBe('Coral reef')->sort->toBe(5)->is_active->toBeFalse()->image->toBe($slide->image);

    $path = substr($slide->image, strlen('/storage/'));
    $this->actingAs($this->admin)->delete(route('admin.content.hero-slides.destroy', $slide))->assertRedirect();
    expect(HeroSlide::query()->find($slide->id))->toBeNull();
    Storage::disk('public')->assertMissing($path);
});

test('hero slides are reordered from the drag handles', function () {
    [$a, $b, $c] = HeroSlide::factory()->count(3)->sequence(['sort' => 0], ['sort' => 1], ['sort' => 2])->create();

    $this->actingAs($this->admin)->postJson(route('admin.content.hero-slides.reorder'), ['categories' => [$c->id, $a->id, $b->id], 'items' => []])
        ->assertOk()->assertJsonPath('message', 'Order saved.');

    expect([$c->fresh()->sort, $a->fresh()->sort, $b->fresh()->sort])->toBe([0, 1, 2]);

    $this->actingAs($this->admin)->postJson(route('admin.content.hero-slides.reorder'), ['categories' => [999]])->assertUnprocessable();
});

test('offers are created, validated, updated and deleted', function () {
    $this->actingAs($this->admin)->get(route('admin.content.offers.create'))->assertOk()->assertSee('Discount sticker');

    $this->actingAs($this->admin)->post(route('admin.content.offers.store'), [
        'title' => ['en' => ''], 'cta_label' => ['en' => 'Go'], 'link' => '//evil.example', 'theme' => 'pink',
        'starts_on' => '2027-02-01', 'ends_on' => '2027-01-01',
    ])->assertSessionHasErrors(['title.en', 'link', 'theme', 'ends_on']);

    $this->actingAs($this->admin)->post(route('admin.content.offers.store'), [
        'title' => ['en' => 'Nile cruises', 'it' => 'Crociere sul Nilo'], 'subtitle' => ['en' => 'All meals on board'],
        'cta_label' => ['en' => 'Book now', 'it' => 'Prenota ora'], 'link' => '/nile', 'theme' => 'navy', 'badge' => ' 20% ',
        'image_file' => UploadedFile::fake()->image('ship.png', 640, 340), 'is_active' => '1',
    ])->assertSessionHasNoErrors()->assertRedirect(route('admin.content.offers.index'));

    $offer = Offer::query()->firstOrFail();
    expect($offer)->theme->toBe(OfferTheme::Navy)->badge->toBe('20%')->link->toBe('/nile')->image->toStartWith('/storage/offers/');

    $this->actingAs($this->admin)->get(route('admin.content.offers.index'))->assertOk()->assertSee('Nile cruises')->assertSee('Deep navy');

    $this->actingAs($this->admin)->put(route('admin.content.offers.update', $offer), [
        'title' => ['en' => 'Nile cruises'], 'cta_label' => ['en' => 'Book now'], 'link' => 'https://example.com/nile', 'theme' => 'sunset',
        'badge' => '', 'starts_on' => now()->addWeek()->toDateString(), 'is_active' => '1', 'remove_image' => '1',
    ])->assertSessionHasNoErrors();
    expect($offer->fresh())->theme->toBe(OfferTheme::Sunset)->badge->toBeNull()->image->toBeNull()->status()->toBe('scheduled');

    $this->actingAs($this->admin)->delete(route('admin.content.offers.destroy', $offer))->assertRedirect();
    expect(Offer::query()->count())->toBe(0);
});

test('customers cannot manage home content', function () {
    $customer = User::factory()->role(UserRole::Customer)->create();

    $this->actingAs($customer)->post(route('admin.content.offers.store'), [
        'title' => ['en' => 'Free trip'], 'cta_label' => ['en' => 'Go'], 'link' => '/trips', 'theme' => 'ocean',
    ]);
    $this->actingAs($customer)->postJson(route('admin.content.hero-slides.reorder'), ['categories' => []]);

    expect(Offer::query()->count())->toBe(0);
});
