<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Trip card v2: a highlight badge (best seller / popular) and up to two feature chips (App\Enums\TripFeature). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('trips', function (Blueprint $table) {
            $table->string('card_badge', 20)->nullable()->after('featured');
            $table->json('card_features')->nullable()->after('card_badge');
        });
    }

    public function down(): void
    {
        Schema::table('trips', function (Blueprint $table) {
            $table->dropColumn(['card_badge', 'card_features']);
        });
    }
};
