<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Trip route (replaces the single meeting point): ordered stops {name: {en, it}, kind: pickup|stop|dropoff, lat, lng}.
 * The first stop is also kept in meeting_point/lat/lng so confirmations and vouchers keep working.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('trips', function (Blueprint $table) {
            $table->json('route_stops')->nullable()->after('meeting_point');
        });
    }

    public function down(): void
    {
        Schema::table('trips', function (Blueprint $table) {
            $table->dropColumn('route_stops');
        });
    }
};
