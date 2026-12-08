<?php

use App\Models\Amenity;
use App\Models\Building;
use App\Models\Room;

beforeEach(function () {
    $this->withoutVite();
    $this->admin = staffUser();
});

test('the amenities page lists the seeded amenities with their usage', function () {
    Building::factory()->create(['amenities' => ['wifi', 'pool']]);

    $this->actingAs($this->admin)->get(route('admin.amenities.index'))
        ->assertOk()->assertSee('Swimming pool')->assertSee('Edit amenity: Wi-Fi');

    $this->actingAs($this->admin)->get(route('admin.amenities.index', ['new' => 1]))->assertOk()->assertSee('New amenity');
});

test('an amenity is created with a code from its name, then updated', function () {
    $this->actingAs($this->admin)->post(route('admin.amenities.store'), [
        'name' => ['en' => 'Rooftop terrace', 'it' => 'Terrazza panoramica'], 'icon' => 'terrace', 'category' => 'wellness', 'is_featured' => '1', 'sort' => 30, 'is_active' => '1',
    ])->assertSessionHasNoErrors()->assertRedirect();

    $amenity = Amenity::query()->where('code', 'rooftop_terrace')->firstOrFail();
    expect($amenity->icon)->toBe('terrace')->and($amenity->category)->toBe('wellness')->and($amenity->is_featured)->toBeTrue()->and($amenity->getTranslations('name'))->toBe(['en' => 'Rooftop terrace', 'it' => 'Terrazza panoramica']);

    $this->actingAs($this->admin)->put(route('admin.amenities.update', $amenity), [
        'name' => ['en' => 'Roof terrace'], 'icon' => 'sun', 'category' => 'nowhere', 'is_active' => '0',
    ])->assertSessionHasErrors(['icon', 'category']);

    $this->actingAs($this->admin)->put(route('admin.amenities.update', $amenity), [
        'name' => ['en' => 'Roof terrace'], 'icon' => 'palm', 'category' => 'food', 'is_active' => '0',
    ])->assertSessionHasNoErrors();

    expect($amenity->fresh())->name->toBe('Roof terrace')->icon->toBe('palm')->is_active->toBeFalse()->is_featured->toBeFalse()->category->toBe('food')->code->toBe('rooftop_terrace');
});

test('deleting an amenity removes it from buildings and rooms', function () {
    $room = Room::factory()->create(['amenities' => ['wifi', 'safe']]);
    $room->building->update(['amenities' => ['safe', 'pool']]);

    $this->actingAs($this->admin)->delete(route('admin.amenities.destroy', Amenity::query()->where('code', 'safe')->firstOrFail()))
        ->assertRedirect(route('admin.amenities.index'));

    expect(Amenity::query()->where('code', 'safe')->exists())->toBeFalse()
        ->and($room->fresh()->amenities)->toBe(['wifi'])
        ->and($room->building->fresh()->amenities)->toBe(['pool']);
});

test('the building API presents amenities with label and icon, hiding inactive ones', function () {
    Amenity::query()->where('code', 'spa')->update(['is_active' => false]);
    $building = Building::factory()->create(['amenities' => ['pool', 'wifi', 'spa', 'rooftop_bar'], 'status' => 'published']);

    $this->getJson("/api/v1/buildings/{$building->slug}")->assertOk()->assertJsonPath('data.amenity_details', [
        ['code' => 'wifi', 'label' => 'Wi-Fi', 'icon' => 'wifi', 'category' => 'internet', 'featured' => true],
        ['code' => 'pool', 'label' => 'Swimming pool', 'icon' => 'pool', 'category' => 'wellness', 'featured' => true],
        ['code' => 'rooftop_bar', 'label' => 'Rooftop Bar', 'icon' => 'check', 'category' => 'general', 'featured' => false],
    ]);
});
