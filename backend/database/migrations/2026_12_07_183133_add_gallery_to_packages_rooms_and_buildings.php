<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Photo galleries edited in the admin: list of {path, alt: {locale: text}|null}, in display order.
 */
return new class extends Migration
{
    private const TABLES = ['packages', 'rooms', 'buildings'];

    public function up(): void
    {
        foreach (self::TABLES as $table) {
            Schema::table($table, fn (Blueprint $blueprint) => $blueprint->json('gallery')->nullable()->after('cover_image'));
        }
    }

    public function down(): void
    {
        foreach (self::TABLES as $table) {
            Schema::table($table, fn (Blueprint $blueprint) => $blueprint->dropColumn('gallery'));
        }
    }
};
