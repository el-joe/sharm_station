<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Every customer of a booking can review it (review QR code of partner bookings), not only the booker.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('reviews', function (Blueprint $table): void {
            $table->index('booking_id');
            $table->dropUnique(['booking_id']);
        });
    }

    public function down(): void
    {
        Schema::table('reviews', function (Blueprint $table): void {
            $table->unique('booking_id');
            $table->dropIndex(['booking_id']);
        });
    }
};
