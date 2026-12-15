<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Trip card features ("what's included" chips) become an admin list with an icon, seeded from the former fixed list
 * (same codes, so trips keep their features).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('trip_card_features', function (Blueprint $table) {
            $table->id();
            $table->string('code', 60)->unique();
            $table->json('name');
            $table->string('icon', 40)->default('check');
            $table->unsignedSmallInteger('sort')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        $seed = [
            ['hotel_pickup', 'Hotel pickup', 'Prelievo in hotel', 'shuttle'],
            ['snorkeling', 'Snorkeling', 'Snorkeling', 'fish'],
            ['diving', 'Diving', 'Immersioni', 'sea_view'],
            ['boat_trip', 'Boat trip', 'Gita in barca', 'ship'],
            ['museum_visit', 'Museum visit', 'Visita al museo', 'landmark'],
            ['hotel_stay', 'Hotel stay', 'Soggiorno in hotel', 'bed'],
            ['expert_guide', 'Expert guide', 'Guida esperta', 'guide'],
            ['meals_included', 'Meals included', 'Pasti inclusi', 'restaurant'],
            ['photo_stops', 'Photo stops', 'Soste fotografiche', 'camera'],
            ['desert_safari', 'Desert safari', 'Safari nel deserto', 'mountain_view'],
            ['private_vehicle', 'Private vehicle', 'Veicolo privato', 'car'],
            ['entry_fees', 'Entry fees included', 'Ingressi inclusi', 'ticket'],
        ];

        DB::table('trip_card_features')->insert(array_map(fn (array $row, int $sort): array => [
            'code' => $row[0],
            'name' => json_encode(['en' => $row[1], 'it' => $row[2]]),
            'icon' => $row[3],
            'sort' => $sort,
            'is_active' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ], $seed, array_keys($seed)));
    }

    public function down(): void
    {
        Schema::dropIfExists('trip_card_features');
    }
};
