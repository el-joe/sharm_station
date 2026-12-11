<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Meal plans (board types) managed in the admin, offered per room with a supplement per guest per night, and the
 * plan chosen for each booked room.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('meal_plans', function (Blueprint $table): void {
            $table->id();
            $table->string('code', 20)->unique();
            $table->json('name');
            $table->json('description')->nullable();
            $table->unsignedSmallInteger('sort')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('room_meal_plans', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('room_id')->constrained()->cascadeOnDelete();
            $table->foreignId('meal_plan_id')->constrained()->cascadeOnDelete();
            $table->decimal('adult_price', 10, 2)->default(0);
            $table->decimal('child_price', 10, 2)->default(0);
            $table->boolean('is_default')->default(false);
            $table->timestamps();
            $table->unique(['room_id', 'meal_plan_id']);
        });

        Schema::table('booking_rooms', function (Blueprint $table): void {
            $table->foreignId('meal_plan_id')->nullable()->after('room_option_id')->constrained()->nullOnDelete();
            $table->string('meal_plan_name')->nullable()->after('meal_plan_id');
        });
    }

    public function down(): void
    {
        Schema::table('booking_rooms', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('meal_plan_id');
            $table->dropColumn('meal_plan_name');
        });
        Schema::dropIfExists('room_meal_plans');
        Schema::dropIfExists('meal_plans');
    }
};
