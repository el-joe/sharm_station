<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Hotel contracts price children by position ("1st child 0-11.99 free, 2nd child 6-11.99 50%"): an age range can apply
 * to one child number only. Null = every child. Children are numbered from the oldest.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('child_age_bands', function (Blueprint $table) {
            $table->unsignedTinyInteger('child_position')->nullable()->after('max_age');
        });
    }

    public function down(): void
    {
        Schema::table('child_age_bands', function (Blueprint $table) {
            $table->dropColumn('child_position');
        });
    }
};
