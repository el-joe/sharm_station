<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Products can show the site's "Cancellation policy" page (Content → Pages) instead of their own cancellation text.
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
                $table->boolean('cancellation_from_page')->default(false)->after('cancellation_policy');
            });
        }
    }

    public function down(): void
    {
        foreach ($this->tables as $name) {
            Schema::table($name, function (Blueprint $table) {
                $table->dropColumn('cancellation_from_page');
            });
        }
    }
};
