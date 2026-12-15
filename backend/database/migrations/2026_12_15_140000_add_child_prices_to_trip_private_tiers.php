<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Private tier child prices: price per child age range of the trip's children policy, keyed "min-max" (e.g. "4-8").
 * A range without a price keeps the policy rule (free, % off...) applied to the tier's adult price.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('trip_private_tiers', function (Blueprint $table) {
            $table->json('child_prices')->nullable()->after('price_per_person');
        });
    }

    public function down(): void
    {
        Schema::table('trip_private_tiers', function (Blueprint $table) {
            $table->dropColumn('child_prices');
        });
    }
};
