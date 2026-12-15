<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Currency the admin enters a product's prices in (EUR or USD). Prices stay as entered; the pricing layer converts them
 * to the EUR base with the current rate (CurrencyService), so a USD product shows its exact USD price to clients.
 * Rooms follow their building, room options their trip or package.
 */
return new class extends Migration
{
    /**
     * @var list<string>
     */
    private array $tables = ['trips', 'packages', 'buildings'];

    public function up(): void
    {
        foreach ($this->tables as $name) {
            Schema::table($name, function (Blueprint $table) {
                $table->char('price_currency', 3)->default('EUR')->after('status');
            });
        }
    }

    public function down(): void
    {
        foreach ($this->tables as $name) {
            Schema::table($name, function (Blueprint $table) {
                $table->dropColumn('price_currency');
            });
        }
    }
};
