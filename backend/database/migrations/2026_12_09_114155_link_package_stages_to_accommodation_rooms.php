<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Package stage hotels come from the accommodation catalogue: a stage offers rooms of existing buildings, priced
 * and held like a stay. The hand-typed package room options (name, price and capacity per stage) are removed.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('package_stage_rooms', function (Blueprint $table) {
            $table->id();
            $table->foreignId('package_stage_id')->constrained()->cascadeOnDelete();
            $table->foreignId('room_id')->constrained()->cascadeOnDelete();
            $table->unsignedSmallInteger('sort')->default(0);
            $table->timestamps();

            $table->unique(['package_stage_id', 'room_id']);
        });

        $packageOptions = DB::table('room_options')->where('owner_type', 'package')->pluck('id');

        foreach (['product_prices', 'season_prices'] as $prices) {
            DB::table($prices)->where('priceable_type', 'room_option')->whereIn('priceable_id', $packageOptions)->delete();
        }

        DB::table('room_options')->whereIn('id', $packageOptions)->delete();

        Schema::table('room_options', function (Blueprint $table) {
            $table->dropColumn('stage_position');
        });
    }

    public function down(): void
    {
        Schema::table('room_options', function (Blueprint $table) {
            $table->unsignedSmallInteger('stage_position')->nullable()->after('owner_id');
        });

        Schema::dropIfExists('package_stage_rooms');
    }
};
