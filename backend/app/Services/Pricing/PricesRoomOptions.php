<?php

namespace App\Services\Pricing;

use App\DTOs\Pricing\QuoteLineData;
use App\DTOs\Pricing\QuoteRequestData;
use App\DTOs\Pricing\QuoteResultData;
use App\DTOs\Pricing\RoomOptionSelectionData;
use App\DTOs\Pricing\RoomQuoteRequestData;
use App\Enums\RoomPricePeriod;
use App\Enums\RoomPricingMode;
use App\Models\ChildPolicy;
use App\Models\Room;
use App\Models\RoomOption;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

/**
 * Rooms added to a trip or package (SRS 7.1), with the allocation rules of SRS 7.2 (every guest in exactly one room,
 * capacity, no child alone, no empty room):
 * - hotel rooms of the destination (hotelRoomLines): accommodation stays, priced and checked by RoomPricingEngine
 *   (seasons, policies, meal plans, extras, taxes, free units). Not commissionable, like accommodation (CR-11);
 * - cabins of Nile trips (roomOptionLines): priced from the PriceResolver (nationality group + season of the first
 *   night), with the trip commission.
 *
 * Requires $prices (PriceResolver), $roomPricing (RoomPricingEngine), $rooms (RoomRepositoryInterface) and the
 * BuildsQuotes trait on the using class.
 */
trait PricesRoomOptions
{
    /**
     * One line per hotel room of the request, the rooms of each stay priced together as one accommodation booking.
     *
     * @param  array<int, array{start: CarbonImmutable, nights: int, label: string|null, destination_id: int|null}>  $stays  stage position (0 for trips) => stay
     * @return list<QuoteLineData>
     */
    private function hotelRoomLines(QuoteRequestData $request, array $stays, string $product): array
    {
        $byStay = [];

        foreach ($request->roomOptions as $index => $selection) {
            if ($selection->isHotelRoom()) {
                $byStay[$selection->stagePosition][$index] = $selection;
            }
        }

        if ($byStay === []) {
            return [];
        }

        $bookable = $this->rooms->findBookableMany($request->hotelRoomIds());
        $lines = [];

        foreach ($byStay as $position => $selections) {
            $stay = $stays[$position] ?? null;

            if ($stay === null) {
                foreach (array_keys($selections) as $index) {
                    $this->addError("room_options.{$index}.room_id", __('allocation.hotel_unavailable', ['product' => $product]));
                }

                continue;
            }

            // A booking being changed keeps its hotel even when its building was moved to another destination.
            $rooms = $request->ignoreBookingId !== null ? $bookable : $bookable->filter(fn (Room $room): bool => $stay['destination_id'] !== null && $room->building->destination_id === $stay['destination_id']);
            $quote = $this->roomPricing->quoteRooms($rooms, new RoomQuoteRequestData(
                checkIn: $stay['start'],
                checkOut: $stay['start']->addDays($stay['nights']),
                adults: $request->adults,
                children: $request->children,
                childAges: $request->childAges,
                partner: $request->partner,
                currency: $request->currency,
                nationalityCode: $request->nationalityCode,
                nationalityGroupId: $request->nationalityGroupId,
                rooms: array_values(array_map(fn (RoomOptionSelectionData $selection) => $selection->allocation(), $selections)),
                multiRoom: true,
                partyGiven: true,
                ignoreBookingId: $request->ignoreBookingId,
            ));
            $indexes = array_keys($selections);

            // The trip or package quote already reports missing children ages.
            foreach (array_diff_key($quote->errors, ['child_ages' => true]) as $field => $messages) {
                $target = preg_match('/^rooms\.(\d+)\.(.+)$/', $field, $match) === 1 ? "room_options.{$indexes[(int) $match[1]]}.{$match[2]}" : 'room_options';

                foreach ($messages as $message) {
                    $this->addError($target, $stay['label'] !== null ? $stay['label'].': '.$message : $message);
                }
            }

            foreach ($quote->context['rooms'] as $room) {
                $lines[] = $this->hotelRoomLine($rooms->firstWhere('id', $room['room_id']), $room, $position, $stay, $quote);
            }
        }

        return $lines;
    }

    /**
     * @param  array<string, mixed>  $room  room summary of the stay quote
     * @param  array{start: CarbonImmutable, nights: int, label: string|null, destination_id: int|null}  $stay
     */
    private function hotelRoomLine(Room $model, array $room, int $position, array $stay, QuoteResultData $quote): QuoteLineData
    {
        $roomName = $model->building->name.' · '.$room['name'];
        $name = implode(' · ', array_filter([$roomName, $stay['label']]));
        $occupants = $room['adults'].' ad.'.($room['children_ages'] !== [] ? ' + '.count($room['children_ages']).' ch.' : '');
        $nights = array_values(array_filter($quote->linesOfType(QuoteLineData::TYPE_NIGHT), fn (QuoteLineData $line): bool => $line->meta['room_index'] === $room['index']));
        $taxes = $room['nights'] * (float) $quote->context['tax_per_night'];

        return $this->line(QuoteLineData::TYPE_ROOM, $name.' ('.$occupants.')'.($room['meal_plan'] !== null ? ' · '.$room['meal_plan']['name'] : ''), 1, $room['total'] + $taxes, [
            'room_id' => $room['room_id'],
            'room_name' => $roomName,
            'room_number' => $room['number'],
            'stage_position' => $position > 0 ? $position : null,
            'building_id' => $model->building_id,
            'building_slug' => $model->building->slug,
            'stars' => $model->building->stars,
            'pricing_mode' => $room['pricing_mode'],
            'price' => round($room['room_total'] / max(1, $room['nights']), 2),
            'nights' => $room['nights'],
            'start_date' => $stay['start']->toDateString(),
            'dates' => array_map(fn (QuoteLineData $line): string => $line->meta['date'], $nights),
            'seasons' => array_values(array_unique(array_filter(array_map(fn (QuoteLineData $line): ?string => $line->meta['season'], $nights)))),
            'adults' => $room['adults'],
            'children_ages' => $room['children_ages'],
            'extra_beds' => $room['extra_beds'],
            'cots' => $room['cots'],
            'meal_plan' => $room['meal_plan'],
            'extras_total' => $room['extras_total'],
            'taxes' => round($taxes, 2),
            'guests' => $room['guests'],
        ], commissionable: false);
    }

    /**
     * @param  Collection<int, RoomOption>  $options
     * @param  array<int, array{start: CarbonImmutable, nights: int, label: string|null}>  $stages  stage position (0 for trips) => stay
     * @return list<QuoteLineData>
     */
    private function roomOptionLines(Collection $options, QuoteRequestData $request, array $stages, ?ChildPolicy $policy, string $product): array
    {
        $selections = array_filter($request->roomOptions, fn (RoomOptionSelectionData $selection): bool => ! $selection->isHotelRoom());

        if ($selections === []) {
            return [];
        }

        if ($stages === []) {
            $this->addError('room_options', __('allocation.options_multi_day_only'));

            return [];
        }

        $available = $options->filter(fn (RoomOption $option): bool => $option->is_active)->keyBy('id');
        $lines = [];
        $byStage = [];
        $quantities = [];

        foreach ($selections as $index => $selection) {
            /** @var RoomOption|null $option */
            $option = $available->get($selection->roomOptionId);
            $stageKey = 0;

            if ($option === null || ! isset($stages[$stageKey])) {
                $this->addError("room_options.{$index}.room_option_id", __('allocation.option_unavailable', ['id' => $selection->roomOptionId, 'product' => $product]));

                continue;
            }

            $quantities[$option->id] = ($quantities[$option->id] ?? 0) + 1;

            if ($quantities[$option->id] === $option->max_quantity + 1) {
                $this->addError("room_options.{$index}.room_option_id", __('allocation.option_quantity', ['max' => $option->max_quantity, 'name' => $option->label()]));
            }

            $this->validateOccupancy($option->max_adults, $option->max_children, $option->max_total, $selection, $index);
            $byStage[$stageKey][] = [$option->max_total, $selection];
            $lines[] = $this->roomOptionLine($option, $selection, $stages[$stageKey], $stageKey, $policy);
        }

        foreach ($byStage as $stageKey => $selected) {
            $this->validateStageAllocation($request, $selected, $stageKey);
            $this->limitPartnerRooms(count($selected), 'room_options');
        }

        return $lines;
    }

    /**
     * One room's occupancy: not empty, an adult present, within the room's capacity.
     */
    private function validateOccupancy(int $maxAdults, int $maxChildren, int $maxTotal, RoomOptionSelectionData $selection, int $index): void
    {
        $room = __('allocation.room_number', ['number' => $index + 1]);
        $prefix = "room_options.{$index}.";
        $children = count($selection->childAges);

        if ($selection->guests() === 0) {
            $this->addError($prefix.'adults', __('allocation.empty_room', ['room' => $room]));

            return;
        }

        if ($selection->adults < 1) {
            $this->addError($prefix.'adults', __('allocation.child_without_adult'));
        }

        if ($selection->adults > $maxAdults) {
            $this->addError($prefix.'adults', __('allocation.max_adults', ['room' => $room, 'max' => $maxAdults]));
        }

        if ($children > $maxChildren) {
            $this->addError($prefix.'children_ages', __('allocation.max_children', ['room' => $room, 'max' => $maxChildren]));
        }

        if ($selection->guests() > $maxTotal) {
            $this->addError($prefix.'adults', __('allocation.capacity', ['room' => $room, 'max' => $maxTotal]));
        }
    }

    /**
     * Every guest of the party sleeps in exactly one room of the stage.
     *
     * @param  list<array{0: int, 1: RoomOptionSelectionData}>  $selected  room capacity (max guests) and its occupants
     */
    private function validateStageAllocation(QuoteRequestData $request, array $selected, int $stageKey): void
    {
        $party = $request->persons();
        $capacity = array_sum(array_map(fn (array $pair): int => $pair[0], $selected));
        $adults = array_sum(array_map(fn (array $pair): int => $pair[1]->adults, $selected));
        $ages = array_merge([], ...array_map(fn (array $pair): array => $pair[1]->childAges, $selected));
        $expected = array_slice($request->childAges, 0, $request->children);
        sort($ages);
        sort($expected);

        if ($capacity < $party) {
            $this->addError('room_options', $stageKey > 0
                ? __('allocation.option_cannot_fit', ['stage' => $stageKey, 'count' => $party])
                : __('allocation.trip_cannot_fit', ['count' => $party]));
        } elseif ($adults !== $request->adults || $ages !== $expected) {
            $this->addError('room_options', $stageKey > 0
                ? __('allocation.option_stage', ['stage' => $stageKey])
                : __('allocation.trip_every_guest'));
        }
    }

    /**
     * Per room: the price for any occupancy within capacity; per person: adults at the price, children by the
     * product's age bands. Per night prices are multiplied by the stage nights.
     *
     * @param  array{start: CarbonImmutable, nights: int, label: string|null}  $stage
     */
    private function roomOptionLine(RoomOption $option, RoomOptionSelectionData $selection, array $stage, int $stageKey, ?ChildPolicy $policy): QuoteLineData
    {
        $resolved = $this->prices->resolve($option, $this->nationalityGroup?->id, $stage['start']);
        $price = $resolved->price('price') ?? (float) $option->price;
        $periods = $option->price_period === RoomPricePeriod::PerNight ? max(1, $stage['nights']) : 1;
        $guests = [];

        if ($option->pricing_mode === RoomPricingMode::PerPerson) {
            $perStay = $price * $selection->adults;
            $discounted = 0;
            $positions = $policy?->positionsFor($selection->childAges) ?? [];

            foreach ($selection->childAges as $index => $age) {
                $band = $policy !== null && $age < $policy->adult_from_age ? $policy->bandForAge($age, $positions[$index] ?? null) : null;
                $allowed = $policy?->max_discounted_children === null || $discounted < $policy->max_discounted_children;
                $childPrice = $band !== null && $allowed ? $band->applyTo($price) : $price;
                $discounted += $childPrice < $price ? 1 : 0;
                $perStay += $childPrice;
                $guests[] = ['type' => 'child', 'age' => $age, 'price' => round($childPrice * $periods, 2), 'discount' => round(($price - $childPrice) * $periods, 2)];
            }

            $unitPrice = $perStay * $periods;
        } else {
            $unitPrice = $price * $periods;
        }

        $occupants = $selection->adults.' ad.'.($selection->childAges !== [] ? ' + '.count($selection->childAges).' ch.' : '');

        return $this->line(QuoteLineData::TYPE_ROOM, $option->label().($stage['label'] !== null ? ' · '.$stage['label'] : '').' ('.$occupants.')', 1, $unitPrice, [
            'room_option_id' => $option->id,
            'stage_position' => null,
            'unit_type' => $option->unit_type->value,
            'stars' => $option->stars,
            'pricing_mode' => $option->pricing_mode->value,
            'price_period' => $option->price_period->value,
            'price' => round($price, 2),
            'nights' => $stage['nights'],
            'start_date' => $stage['start']->toDateString(),
            'adults' => $selection->adults,
            'children_ages' => $selection->childAges,
            'guests' => $guests,
            'price_source' => $resolved->source('price')?->value,
        ]);
    }
}
