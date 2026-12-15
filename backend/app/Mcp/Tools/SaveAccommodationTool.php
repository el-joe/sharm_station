<?php

namespace App\Mcp\Tools;

use App\DTOs\Building\BuildingData;
use App\DTOs\Room\RoomData;
use App\Enums\PublishStatus;
use App\Exceptions\DomainValidationException;
use App\Http\Requests\Admin\BuildingRequest;
use App\Http\Requests\Admin\RoomRequest;
use App\Mcp\Tools\Concerns\RunsAdminForms;
use App\Models\Building;
use App\Models\Room;
use App\Services\BuildingService;
use App\Services\RoomService;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\ResponseFactory;
use Laravel\Mcp\Server\Attributes\Description;
use Laravel\Mcp\Server\Attributes\Name;
use Laravel\Mcp\Server\Tool;

#[Name('save_accommodation')]
#[Description('Create an accommodation (building: hotel, apartment, villa, hostel) with its rooms, or update one (pass id) and add/update rooms (rooms[].id to update). "building" and each room use the admin form fields (describe_catalogue_schema → accommodation, room). Everything is validated first and saved in one transaction: either all of it is saved or nothing. New buildings are draft unless building.status is set. dry_run true (default) validates only. Prices of rooms are base prices; seasons go through set_price_matrix, children rules through set_children_policy.')]
class SaveAccommodationTool extends Tool
{
    use RunsAdminForms;

    public function handle(Request $request, BuildingService $buildings, RoomService $rooms): Response|ResponseFactory
    {
        $id = $request->integer('id') ?: null;
        $building = $id !== null ? Building::query()->find($id) : null;

        if ($id !== null && $building === null) {
            return Response::error("Accommodation {$id} not found. Use list_accommodations to find ids.");
        }

        $buildingData = (array) $request->get('building', []);
        $roomRows = array_values((array) $request->get('rooms', []));

        if ($building === null && $buildingData === []) {
            return Response::error('Pass "building" to create an accommodation.');
        }

        $buildingPayload = null;

        if ($buildingData !== []) {
            $buildingData['status'] ??= $building?->status?->value ?? PublishStatus::Draft->value;
            $buildingPayload = $this->adminForm(BuildingRequest::class, $buildingData, $request, $building ? ['building' => $building] : [])->payload();
        }

        $dryRun = $request->boolean('dry_run', true);

        // Rooms are validated after the building is saved (rolled back on a dry run), so a new building's id is real.
        return $this->saveOrPreview($dryRun, function () use ($request, $id, $building, $buildingPayload, $roomRows, $buildings, $rooms, $dryRun): Response|ResponseFactory {
            $saved = match (true) {
                $building === null => $buildings->create(BuildingData::fromArray($buildingPayload)),
                $buildingPayload !== null => $buildings->update($building, BuildingData::fromArray($buildingPayload)),
                default => $building,
            };
            $roomIds = [];

            foreach ($roomRows as $row) {
                $room = isset($row['id']) ? Room::query()->where('building_id', $saved->id)->find((int) $row['id']) : null;

                if (isset($row['id']) && $room === null) {
                    throw new DomainValidationException("Room {$row['id']} does not belong to accommodation {$id}.");
                }

                $row['building_id'] = $saved->id;
                unset($row['id']);
                $payload = $this->adminForm(RoomRequest::class, $row, $request, $room ? ['room' => $room] : [])->payload();
                $roomIds[] = ($room ? $rooms->update($room, RoomData::fromArray($payload)) : $rooms->create(RoomData::fromArray($payload)))->id;
            }

            return $this->savedResponse('accommodation', $saved, $building === null, $dryRun, $dryRun ? [] : [
                'room_ids' => $roomIds,
                'status' => $saved->status->value,
                'admin_url' => route('admin.buildings.edit', $saved),
            ]);
        });
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            'id' => $schema->integer()->min(1)->description('Accommodation (building) id to update; omit to create.'),
            'building' => $schema->object()->description('Admin building form fields (required when creating), e.g. {"name":{"en":"…"},"type":"hotel","destination_id":1,"stars":5,"price_currency":"EUR","taxes_included":true,"deposit_percent":30}.'),
            'rooms' => $schema->array()->items($schema->object())->max(30)->description('Rooms to create (no id) or update (with id): admin room form fields, e.g. {"name":{"en":"Deluxe sea view"},"room_type":"double","max_adults":2,"max_children":2,"max_total":4,"pricing_mode":"per_room","base_price":120,"units":5,"min_nights":1,"status":"active"}.'),
            'dry_run' => $schema->boolean()->description('Validate only (default true). Set false to save.'),
        ];
    }
}
