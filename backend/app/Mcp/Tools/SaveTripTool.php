<?php

namespace App\Mcp\Tools;

use App\DTOs\Trip\TripData;
use App\Enums\PublishStatus;
use App\Http\Requests\Admin\TripRequest;
use App\Mcp\Tools\Concerns\RunsAdminForms;
use App\Models\Trip;
use App\Services\TripService;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\ResponseFactory;
use Laravel\Mcp\Server\Attributes\Description;
use Laravel\Mcp\Server\Attributes\Name;
use Laravel\Mcp\Server\Tool;

#[Name('save_trip')]
#[Description('Create a trip of any type (single_day, multi_day, nile) or update one (pass id). "data" uses exactly the admin trip form fields; call describe_catalogue_schema first for the types, fields, rules and option codes. Runs the admin validation and permission rules (editors cannot change prices). New trips are saved as draft unless data.status is set. With dry_run true (default) nothing is saved: the normalised input is returned. Returns the trip id.')]
class SaveTripTool extends Tool
{
    use RunsAdminForms;

    public function handle(Request $request, TripService $trips): Response|ResponseFactory
    {
        $id = $request->integer('id') ?: null;
        $trip = $id !== null ? Trip::query()->find($id) : null;

        if ($id !== null && $trip === null) {
            return Response::error("Trip {$id} not found. Use list_trips to find ids.");
        }

        $data = (array) $request->get('data', []);
        $data['status'] ??= $trip?->status?->value ?? PublishStatus::Draft->value;
        $payload = $this->adminForm(TripRequest::class, $data, $request, $trip ? ['trip' => $trip] : [])->tripPayload();
        $dryRun = $request->boolean('dry_run', true);

        return $this->saveOrPreview($dryRun, function () use ($trip, $trips, $payload, $dryRun): ResponseFactory {
            $saved = $trip ? $trips->update($trip, TripData::fromArray($payload)) : $trips->create(TripData::fromArray($payload));

            return $this->savedResponse('trip', $saved, $trip === null, $dryRun, $dryRun ? ['normalised_input' => $payload] : [
                'slug' => $saved->slug,
                'status' => $saved->status->value,
                'admin_url' => route('admin.trips.edit', $saved),
                'next' => 'Set prices with set_price_matrix (product_type trip) and children rules with set_children_policy.',
            ]);
        });
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            'id' => $schema->integer()->min(1)->description('Trip id to update; omit to create.'),
            'data' => $schema->object()->required()->description('Admin trip form fields, e.g. {"type":"single_day","title":{"en":"…","it":"…"},"destination_id":1,"pricing_mode":"per_person","group_enabled":true,"base_price":45,"availability":{"group":{"weekdays":[1,3,5]}}}. See describe_catalogue_schema → trip.'),
            'dry_run' => $schema->boolean()->description('Validate only (default true). Set false to save.'),
        ];
    }
}
