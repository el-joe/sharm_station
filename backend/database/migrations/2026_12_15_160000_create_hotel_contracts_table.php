<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Supplier hotel contracts / special offers (net rate sheets) as transcribed from the source PDFs: every imported price,
 * room and policy traces back to the source file, page and extraction date. Also the release period (days before arrival
 * a room/trip can still be booked by partners) of accommodations and trips.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('hotel_contracts', function (Blueprint $table) {
            $table->id();
            $table->string('source_file')->unique();
            $table->string('supplier')->nullable();
            $table->string('hotel_name');
            $table->foreignId('building_id')->nullable()->constrained()->nullOnDelete();
            $table->string('season')->nullable();
            $table->date('travel_from')->nullable();
            $table->date('travel_to')->nullable();
            $table->date('booking_until')->nullable();
            $table->string('status', 20);
            $table->json('data');
            $table->json('report')->nullable();
            $table->date('extracted_on');
            $table->timestamp('imported_at')->nullable();
            $table->timestamps();
        });

        foreach (['buildings', 'trips'] as $name) {
            Schema::table($name, function (Blueprint $table) {
                $table->unsignedSmallInteger('release_days')->nullable()->after('deposit_percent');
            });
        }
    }

    public function down(): void
    {
        foreach (['buildings', 'trips'] as $name) {
            Schema::table($name, function (Blueprint $table) {
                $table->dropColumn('release_days');
            });
        }

        Schema::dropIfExists('hotel_contracts');
    }
};
