<?php

namespace App\Mcp\Tools;

use App\Http\Requests\Admin\ChildPolicyRequest;
use App\Mcp\Tools\Concerns\RunsAdminForms;
use App\Models\Building;
use App\Models\Package;
use App\Models\Room;
use App\Models\Trip;
use App\Services\ChildPolicyService;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\ResponseFactory;
use Laravel\Mcp\Server\Attributes\Description;
use Laravel\Mcp\Server\Attributes\Name;
use Laravel\Mcp\Server\Tool;

#[Name('set_children_policy')]
#[Description('Set the children policy of a trip (any type), package, accommodation or room: whether children are allowed, the age an adult starts at, and age ranges ("bands") with a discount per range, optionally for child #1/#2/#3 only (children are numbered oldest first). A room without its own policy uses its accommodation\'s. Same validation and permission as the admin children tab (manage-prices). dry_run true (default) validates and rolls back.')]
class SetChildrenPolicyTool extends Tool
{
    use RunsAdminForms;

    private const TYPES = [
        'trip' => Trip::class,
        'package' => Package::class,
        'accommodation' => Building::class,
        'room' => Room::class,
    ];

    public function handle(Request $request, ChildPolicyService $policies): Response|ResponseFactory
    {
        $class = self::TYPES[(string) $request->get('owner_type')] ?? null;

        if ($class === null) {
            return Response::error('owner_type must be one of: '.implode(', ', array_keys(self::TYPES)).'.');
        }

        $owner = $class::query()->find($request->integer('id'));

        if ($owner === null) {
            return Response::error("No {$request->get('owner_type')} with id {$request->integer('id')}.");
        }

        $form = $this->adminForm(ChildPolicyRequest::class, (array) $request->get('policy', []), $request);
        $dryRun = $request->boolean('dry_run', true);

        return $this->saveOrPreview($dryRun, function () use ($policies, $owner, $form, $dryRun): ResponseFactory {
            $policy = $policies->save($owner, $form->toData());

            return Response::structured([
                'ok' => true,
                'dry_run' => $dryRun,
                'message' => $dryRun ? 'Valid: this would succeed. Nothing was saved; call again with dry_run false to save.' : 'Children policy saved.',
                'policy' => $policy->load('bands')->toArray(),
            ]);
        });
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            'owner_type' => $schema->string()->enum(array_keys(self::TYPES))->required(),
            'id' => $schema->integer()->min(1)->required(),
            'policy' => $schema->object()->required()->description('e.g. {"children_allowed":true,"min_child_age":0,"adult_from_age":12,"max_discounted_children":2,"notes":{"en":"…"},"bands":[{"min_age":0,"max_age":5,"child_position":1,"discount_type":"percent","discount_value":100},{"min_age":6,"max_age":11,"discount_type":"percent","discount_value":50}]}. See describe_catalogue_schema → children_policy for discount types.'),
            'dry_run' => $schema->boolean()->description('Validate only (default true). Set false to save.'),
        ];
    }
}
