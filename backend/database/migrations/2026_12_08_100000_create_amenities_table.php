<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Amenities managed in the admin (name, icon, category, top feature, order). Buildings and rooms keep storing the codes in their JSON
 * `amenities` column; this table gives each code its label and icon. Seeded with the codes already in use.
 */
return new class extends Migration
{
    /** code => [en, it, icon, category, top feature] */
    private const SEED = [
        'wifi' => ['Wi-Fi', 'Wi-Fi', 'wifi', 'internet', true],
        'pool' => ['Swimming pool', 'Piscina', 'pool', 'wellness', true],
        'beach' => ['Beach access', 'Accesso alla spiaggia', 'beach', 'wellness', true],
        'breakfast' => ['Breakfast included', 'Colazione inclusa', 'breakfast', 'food', true],
        'restaurant' => ['Restaurant', 'Ristorante', 'restaurant', 'food', false],
        'bar' => ['Bar', 'Bar', 'bar', 'food', false],
        'reception_24h' => ['24-hour reception', 'Reception 24 ore', 'reception', 'services', false],
        'airport_shuttle' => ['Airport shuttle', 'Navetta aeroporto', 'shuttle', 'transport', false],
        'parking' => ['Parking', 'Parcheggio', 'parking', 'transport', false],
        'spa' => ['Spa', 'Spa', 'spa', 'wellness', true],
        'gym' => ['Gym', 'Palestra', 'gym', 'wellness', false],
        'kids_club' => ['Kids club', 'Miniclub', 'kids', 'activities', false],
        'air_conditioning' => ['Air conditioning', 'Aria condizionata', 'air_conditioning', 'room', false],
        'kitchen' => ['Kitchenette', 'Angolo cottura', 'kitchen', 'room', false],
        'minibar' => ['Minibar', 'Minibar', 'minibar', 'room', false],
        'safe' => ['Safe', 'Cassaforte', 'safe', 'room', false],
        'balcony' => ['Balcony', 'Balcone', 'balcony', 'room', false],
        'tv' => ['TV', 'TV', 'tv', 'room', false],
        'sea_view' => ['Sea view', 'Vista mare', 'sea_view', 'room', false],
    ];

    public function up(): void
    {
        Schema::create('amenities', function (Blueprint $table) {
            $table->id();
            $table->string('code', 60)->unique();
            $table->json('name');
            $table->string('icon', 40)->default('check');
            $table->string('category', 30)->default('general');
            $table->boolean('is_featured')->default(false);
            $table->unsignedSmallInteger('sort')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        $now = now();
        $sort = 0;
        DB::table('amenities')->insert(array_map(function (string $code) use (&$sort, $now): array {
            [$en, $it, $icon, $category, $featured] = self::SEED[$code];

            return ['code' => $code, 'name' => json_encode(['en' => $en, 'it' => $it]), 'icon' => $icon, 'category' => $category, 'is_featured' => $featured, 'sort' => ++$sort, 'is_active' => true, 'created_at' => $now, 'updated_at' => $now];
        }, array_keys(self::SEED)));
    }

    public function down(): void
    {
        Schema::dropIfExists('amenities');
    }
};
