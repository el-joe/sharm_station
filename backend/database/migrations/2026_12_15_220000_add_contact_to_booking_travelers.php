<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Contact details per traveller: a partner booking can hold many customers, each with their own phone and e-mail.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('booking_travelers', function (Blueprint $table): void {
            $table->string('email')->nullable()->after('passport_number');
            $table->string('phone', 40)->nullable()->after('email');
        });
    }

    public function down(): void
    {
        Schema::table('booking_travelers', fn (Blueprint $table) => $table->dropColumn(['email', 'phone']));
    }
};
