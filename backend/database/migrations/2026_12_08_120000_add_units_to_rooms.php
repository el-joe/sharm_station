<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * A room record can stand for several identical units (e.g. 5 standard doubles): `rooms.units` is the stock, and
 * each booked unit of a night is its own `room_availability` row (`unit` 1..n). Closures and price overrides stay on
 * unit 1 and apply to the whole room.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('rooms', function (Blueprint $table) {
            $table->unsignedSmallInteger('units')->default(1)->after('max_cots');
        });

        Schema::table('room_availability', function (Blueprint $table) {
            $table->unsignedSmallInteger('unit')->default(1)->after('date');
            $table->unique(['room_id', 'date', 'unit']);
        });

        Schema::table('room_availability', function (Blueprint $table) {
            $table->dropUnique(['room_id', 'date']);
        });
    }

    public function down(): void
    {
        Schema::table('room_availability', function (Blueprint $table) {
            $table->dropUnique(['room_id', 'date', 'unit']);
            $table->dropColumn('unit');
            $table->unique(['room_id', 'date']);
        });

        Schema::table('rooms', function (Blueprint $table) {
            $table->dropColumn('units');
        });
    }
};
