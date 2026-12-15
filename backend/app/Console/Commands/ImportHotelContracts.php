<?php

namespace App\Console\Commands;

use App\Services\HotelContractImporter;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('hotels:import-contracts {--apply : Write to the database (default: dry run)} {--markup= : Selling markup in % over the net contract price (required with --apply)} {--json= : Also write the report as JSON to this path}')]
#[Description('Import supplier hotel contracts (database/data/hotel-contracts) into draft accommodations, rooms, seasons and children policies')]
class ImportHotelContracts extends Command
{
    public function handle(HotelContractImporter $importer): int
    {
        $apply = (bool) $this->option('apply');
        $markup = $this->option('markup');

        if ($apply && ! is_numeric($markup)) {
            $this->error('Pass --markup=<percent> with --apply: contract prices are net and must not be sold at cost.');

            return self::FAILURE;
        }

        $reports = $importer->run($apply, $markup !== null ? (float) $markup : null);

        foreach ($reports as $report) {
            $this->line("<info>{$report['file']}</info> [{$report['status']}]");

            foreach ($report['hotels'] as $hotel) {
                $this->line("  {$hotel['name']}: {$hotel['match']}".($hotel['building_id'] ? " (building #{$hotel['building_id']})" : '').', rooms: '.count($hotel['rooms']));

                foreach ($hotel['conflicts'] as $conflict) {
                    $this->warn("    CONFLICT {$conflict}");
                }
            }
        }

        if ($path = $this->option('json')) {
            file_put_contents($path, json_encode($reports, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
        }

        $this->info(($apply ? 'Imported ' : 'Dry run: ').count($reports).' contract files.');

        return self::SUCCESS;
    }
}
