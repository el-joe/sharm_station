<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Italian URL slug of trips and packages (SEO): the Italian pages use it, "slug" stays the English one and the key.
 */
return new class extends Migration
{
    public function up(): void
    {
        foreach (['trips', 'packages'] as $name) {
            Schema::table($name, function (Blueprint $table) {
                $table->string('slug_it', 180)->nullable()->unique()->after('slug');
            });
        }
    }

    public function down(): void
    {
        foreach (['trips', 'packages'] as $name) {
            Schema::table($name, function (Blueprint $table) {
                $table->dropColumn('slug_it');
            });
        }
    }
};
