<?php

namespace App\Mcp\Tools;

use App\Http\Requests\Admin\SeasonPricesRequest;
use App\Mcp\Tools\Concerns\RunsAdminForms;
use App\Models\Package;
use App\Models\Room;
use App\Models\RoomOption;
use App\Models\TransferFixedRoute;
use App\Models\Trip;
use App\Services\PriceMatrixService;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\ResponseFactory;
use Laravel\Mcp\Server\Attributes\Description;
use Laravel\Mcp\Server\Attributes\Name;
use Laravel\Mcp\Server\Tool;

#[Name('set_price_matrix')]
#[Description('Read or replace the price matrix of a trip, package, room, transfer fixed route or room option: base prices per nationality group and dated seasons. Call it first WITHOUT base and seasons: it returns the price field keys of that product (e.g. adult_price, child_price, unit_prices.5, tier_prices.3), the nationality group ids and the current matrix. Saving REPLACES all seasons: pass every season to keep (with its id). Same validation and permission as the admin price tab (manage-prices). dry_run true (default) runs the full save, including season overlap checks, and rolls it back.')]
class SetPriceMatrixTool extends Tool
{
    use RunsAdminForms;

    private const TYPES = [
        'trip' => Trip::class,
        'package' => Package::class,
        'room' => Room::class,
        'fixed_route' => TransferFixedRoute::class,
        'room_option' => RoomOption::class,
    ];

    public function handle(Request $request, PriceMatrixService $matrix): Response|ResponseFactory
    {
        $class = self::TYPES[(string) $request->get('product_type')] ?? null;

        if ($class === null) {
            return Response::error('product_type must be one of: '.implode(', ', array_keys(self::TYPES)).'.');
        }

        $product = $class::query()->find($request->integer('id'));

        if ($product === null) {
            return Response::error("No {$request->get('product_type')} with id {$request->integer('id')}.");
        }

        if ($product instanceof Trip) {
            $product->load(['unitOptions', 'privateTiers']);
        }

        if (! $request->has('base') && ! $request->has('seasons')) {
            return Response::structured($this->current($matrix, $product));
        }

        $form = $this->adminForm(SeasonPricesRequest::class, [
            'base' => (array) $request->get('base', []),
            'seasons' => (array) $request->get('seasons', []),
        ], $request);
        $dryRun = $request->boolean('dry_run', true);

        return $this->saveOrPreview($dryRun, function () use ($matrix, $product, $form, $dryRun): ResponseFactory {
            $matrix->save($product, $form->baseRows(), $form->rows());

            return Response::structured([
                'ok' => true,
                'dry_run' => $dryRun,
                'message' => $dryRun ? 'Valid: this would succeed. Nothing was saved; call again with dry_run false to save.' : 'Price matrix saved.',
                'matrix' => $this->current($matrix, $product),
            ]);
        });
    }

    /**
     * @return array<string, mixed>
     */
    private function current(PriceMatrixService $matrix, mixed $product): array
    {
        $data = $matrix->editorData($product);

        return [
            'currency' => 'EUR',
            'price_fields' => $data['fields'],
            'nationality_groups' => array_map(fn ($group): array => ['id' => $group->id, 'code' => $group->code, 'is_default' => (bool) $group->is_default], $data['groups']),
            'product_base' => $data['product_base'],
            'base' => $data['base'],
            'seasons' => $data['seasons']->map(fn ($season): array => [
                'id' => $season->id,
                'nationality_group_id' => $season->nationality_group_id,
                'name' => $season->getTranslations('name'),
                'starts_on' => $season->starts_on?->toDateString(),
                'ends_on' => $season->ends_on?->toDateString(),
                'recurring_yearly' => (bool) $season->recurring_yearly,
                'is_active' => (bool) $season->is_active,
                'prices' => collect(array_keys($data['fields']))->mapWithKeys(fn (string $field): array => [$field => $season->priceFor($field)])->all(),
            ])->values()->all(),
        ];
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            'product_type' => $schema->string()->enum(array_keys(self::TYPES))->required(),
            'id' => $schema->integer()->min(1)->required(),
            'base' => $schema->object()->description('Keyed by nationality group id: {"1":{"adult_price":45,"child_price":25}}. Nested keys: unit_prices.{id} → {"unit_prices":{"5":120}}, tier_prices.{id} → {"tier_prices":{"3":200}}. Empty prices mean the product base price applies.'),
            'seasons' => $schema->array()->items($schema->object())->max(120)->description('Every season to keep: {"id":7 (to keep an existing one),"nationality_group_id":null (all groups) or a group id,"name":{"en":"High season","it":"Alta stagione"},"starts_on":"2027-07-01","ends_on":"2027-08-31","recurring_yearly":true,"is_active":true,"adult_price":60,"child_price":30}. Omitted seasons are deleted.'),
            'dry_run' => $schema->boolean()->description('Validate only (default true). Set false to save.'),
        ];
    }
}
