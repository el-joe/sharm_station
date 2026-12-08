<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Accommodation listing v2: a photo badge per property and a wide banner per destination. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('buildings', function (Blueprint $table) {
            $table->string('card_badge', 20)->nullable()->after('featured');
        });
        Schema::table('destinations', function (Blueprint $table) {
            $table->string('banner_image')->nullable()->after('image');
        });
    }

    public function down(): void
    {
        Schema::table('buildings', fn (Blueprint $table) => $table->dropColumn('card_badge'));
        Schema::table('destinations', fn (Blueprint $table) => $table->dropColumn('banner_image'));
    }
};
