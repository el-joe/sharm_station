<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('addons', function (Blueprint $table): void {
            // Per-person add-ons (e.g. marine park fee) priced by child age: free up to child_free_max_age,
            // child_price up to child_max_age, the adult price above.
            $table->unsignedTinyInteger('child_free_max_age')->nullable()->after('price');
            $table->decimal('child_price', 10, 2)->nullable()->after('child_free_max_age');
            $table->unsignedTinyInteger('child_max_age')->nullable()->after('child_price');
        });
    }

    public function down(): void
    {
        Schema::table('addons', function (Blueprint $table): void {
            $table->dropColumn(['child_free_max_age', 'child_price', 'child_max_age']);
        });
    }
};
