<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Payment terms of a partner: days after the booking to pay the balance of a deposit booking (null = the general rule).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('partners', fn (Blueprint $table) => $table->unsignedSmallInteger('balance_due_days')->nullable()->after('coupons_allowed'));
    }

    public function down(): void
    {
        Schema::table('partners', fn (Blueprint $table) => $table->dropColumn('balance_due_days'));
    }
};
