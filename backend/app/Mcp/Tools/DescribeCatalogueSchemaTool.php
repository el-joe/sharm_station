<?php

namespace App\Mcp\Tools;

use App\Http\Requests\Admin\BuildingRequest;
use App\Http\Requests\Admin\ChildPolicyRequest;
use App\Http\Requests\Admin\RoomRequest;
use App\Http\Requests\Admin\TripRequest;
use App\Mcp\Tools\Concerns\RunsAdminForms;
use App\Models\Amenity;
use App\Models\Destination;
use App\Models\NationalityGroup;
use App\Models\TripCardFeature;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\ResponseFactory;
use Laravel\Mcp\Server\Attributes\Description;
use Laravel\Mcp\Server\Attributes\Name;
use Laravel\Mcp\Server\Tool;
use Laravel\Mcp\Server\Tools\Annotations\IsReadOnly;

#[Name('describe_catalogue_schema')]
#[IsReadOnly]
#[Description('The fields, validation rules and option values for save_trip (trip), save_accommodation (accommodation, room) and set_children_policy (children_policy), read from the admin panel\'s own forms, plus the ids of destinations, amenities, trip card features and nationality groups. Rules use Laravel syntax ("in:a,b" lists allowed values; "name.en" means {"name":{"en":…}}; "*" is any list index). Price fields are only listed when your account can manage prices. Call this before any write tool.')]
class DescribeCatalogueSchemaTool extends Tool
{
    use RunsAdminForms;

    public function handle(Request $request): ResponseFactory
    {
        $name = fn ($model): string => (string) $model->translate('name', 'en');

        return Response::structured([
            'trip' => $this->describeRules(TripRequest::class, $request),
            'accommodation' => $this->describeRules(BuildingRequest::class, $request),
            'room' => $this->describeRules(RoomRequest::class, $request),
            'children_policy' => $this->describeRules(ChildPolicyRequest::class, $request),
            'options' => [
                'destinations' => Destination::query()->orderBy('id')->get()->map(fn (Destination $d): array => ['id' => $d->id, 'name' => $name($d)])->all(),
                'amenities' => Amenity::query()->where('is_active', true)->orderBy('sort')->get()->map(fn (Amenity $a): array => ['id' => $a->id, 'code' => $a->code, 'name' => $name($a), 'category' => $a->category])->all(),
                'trip_card_features' => TripCardFeature::query()->where('is_active', true)->orderBy('sort')->get()->map(fn (TripCardFeature $f): array => ['code' => $f->code, 'name' => $name($f)])->all(),
                'nationality_groups' => NationalityGroup::query()->orderBy('id')->get()->map(fn (NationalityGroup $g): array => ['id' => $g->id, 'code' => $g->code])->all(),
            ],
        ]);
    }

    public function schema(JsonSchema $schema): array
    {
        return [];
    }
}
