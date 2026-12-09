<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Package stages no longer describe an included hotel in free text: hotels are an optional extra picked from the
 * accommodation catalogue (package_stage_rooms), and the itinerary shows those hotels.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('package_stages', function (Blueprint $table) {
            $table->dropColumn('accommodation');
        });
    }

    public function down(): void
    {
        Schema::table('package_stages', function (Blueprint $table) {
            $table->json('accommodation')->nullable()->after('nights');
        });
    }
};
