<?php

namespace Database\Seeders;

use App\Models\MealPlan;
use App\Models\Room;
use App\Models\RoomMealPlan;
use Illuminate\Database\Seeder;

/**
 * Standard meal plans, and the seeded rooms offering them: bed & breakfast included, half/full board and all inclusive
 * as supplements per guest per night (single rooms: room only included).
 */
class MealPlanSeeder extends Seeder
{
    public function run(): void
    {
        $plans = collect([
            ['RO', 'Room only', 'Solo pernottamento', 'No meals included.', 'Nessun pasto incluso.'],
            ['BB', 'Bed & breakfast', 'Pernottamento e colazione', 'Breakfast buffet every morning.', 'Colazione a buffet ogni mattina.'],
            ['HB', 'Half board', 'Mezza pensione', 'Breakfast and dinner.', 'Colazione e cena.'],
            ['FB', 'Full board', 'Pensione completa', 'Breakfast, lunch and dinner.', 'Colazione, pranzo e cena.'],
            ['AI', 'All inclusive', 'All inclusive', 'All meals, snacks and local drinks.', 'Tutti i pasti, snack e bevande locali.'],
        ])->mapWithKeys(fn (array $plan, int $sort): array => [$plan[0] => MealPlan::query()->updateOrCreate(
            ['code' => $plan[0]],
            ['name' => ['en' => $plan[1], 'it' => $plan[2]], 'description' => ['en' => $plan[3], 'it' => $plan[4]], 'sort' => $sort, 'is_active' => true],
        )]);

        foreach (Room::query()->get() as $room) {
            $single = $room->max_adults === 1;
            $offers = $single
                ? ['RO' => [0, 0, true], 'BB' => [9, 0, false], 'HB' => [22, 0, false]]
                : ['BB' => [0, 0, true], 'HB' => [15, 8, false], 'FB' => [28, 14, false], 'AI' => [45, 22, false]];

            foreach ($offers as $code => [$adult, $child, $default]) {
                RoomMealPlan::query()->updateOrCreate(
                    ['room_id' => $room->id, 'meal_plan_id' => $plans[$code]->id],
                    ['adult_price' => $adult, 'child_price' => $child, 'is_default' => $default],
                );
            }
        }
    }
}
