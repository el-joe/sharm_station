<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

/**
 * Trip categories become an admin list, seeded from the categories trips already use (same codes, so trips keep theirs).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('trip_categories', function (Blueprint $table) {
            $table->id();
            $table->string('code', 40)->unique();
            $table->json('name');
            $table->unsignedSmallInteger('sort')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        $codes = DB::table('trips')->whereNotNull('category')->where('category', '!=', '')->distinct()->orderBy('category')->pluck('category')->all();

        DB::table('trip_categories')->insert(array_map(fn (string $code, int $sort): array => [
            'code' => $code,
            'name' => json_encode(['en' => Str::headline($code)]),
            'sort' => $sort,
            'is_active' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ], $codes, array_keys($codes)));
    }

    public function down(): void
    {
        Schema::dropIfExists('trip_categories');
    }
};
