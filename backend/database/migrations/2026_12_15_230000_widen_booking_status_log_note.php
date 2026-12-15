<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The history note of a booking change lists every room and customer change: longer than 255 characters on group bookings.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('booking_status_logs', fn (Blueprint $table) => $table->text('note')->nullable()->change());
    }

    public function down(): void
    {
        Schema::table('booking_status_logs', fn (Blueprint $table) => $table->string('note')->nullable()->change());
    }
};
