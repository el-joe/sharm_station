<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * The booking confirmation email lists what to book next ("Complete your trip"): add the placeholder to the
 * stored templates that do not use it yet (the admin can still move or remove it).
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::table('notification_templates')
            ->where('event', 'deposit_confirmed')
            ->where('body', 'not like', '%{{recommendations}}%')
            ->update(['body' => DB::raw("CONCAT(body, '\n\n{{recommendations}}')")]);
    }

    public function down(): void
    {
        DB::table('notification_templates')
            ->where('event', 'deposit_confirmed')
            ->update(['body' => DB::raw("REPLACE(body, '\n\n{{recommendations}}', '')")]);
    }
};
