<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Trips release to partners by the hour (a same-day excursion can close a few hours before), hotels stay in days.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('trips', function (Blueprint $table) {
            $table->renameColumn('release_days', 'release_hours');
        });

        DB::table('trips')->whereNotNull('release_hours')->update(['release_hours' => DB::raw('release_hours * 24')]);
    }

    public function down(): void
    {
        DB::table('trips')->whereNotNull('release_hours')->update(['release_hours' => DB::raw('CEIL(release_hours / 24)')]);

        Schema::table('trips', function (Blueprint $table) {
            $table->renameColumn('release_hours', 'release_days');
        });
    }
};
