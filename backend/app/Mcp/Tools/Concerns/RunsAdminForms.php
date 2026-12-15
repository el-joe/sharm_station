<?php

namespace App\Mcp\Tools\Concerns;

use App\Exceptions\DomainValidationException;
use App\Models\User;
use Closure;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Routing\Route;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rules\Enum;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\ResponseFactory;

/**
 * Write tools run the admin panel's own form requests (same validation, normalisation and permission locks as the back
 * office) and then the same services, so Claude cannot create anything an admin could not.
 */
trait RunsAdminForms
{
    /**
     * Builds and validates an admin form request with $data as its input, the MCP user and optional route model.
     *
     * @template T of FormRequest
     *
     * @param  class-string<T>  $class
     * @param  array<string, mixed>  $data
     * @param  array<string, Model>  $routeModels  e.g. ['trip' => $trip] for updates
     * @return T
     *
     * @throws AuthorizationException
     */
    protected function adminForm(string $class, array $data, Request $request, array $routeModels = []): FormRequest
    {
        $form = $this->unvalidatedForm($class, $data, $request, $routeModels);
        $form->validateResolved();

        return $form;
    }

    /**
     * @template T of FormRequest
     *
     * @param  class-string<T>  $class
     * @param  array<string, mixed>  $data
     * @param  array<string, Model>  $routeModels
     * @return T
     */
    protected function unvalidatedForm(string $class, array $data, Request $request, array $routeModels = []): FormRequest
    {
        $user = $request->user();
        $form = $class::create('/mcp', $routeModels === [] ? 'POST' : 'PUT', $data);
        $form->setContainer(app())->setRedirector(app('redirect'));
        $form->setUserResolver(fn () => $user instanceof User ? $user : null);

        $route = new Route($routeModels === [] ? 'POST' : 'PUT', 'mcp/'.implode('/', array_map(fn (string $key): string => '{'.$key.'}', array_keys($routeModels))), []);
        $route->bind($form);
        foreach ($routeModels as $key => $model) {
            $route->setParameter($key, $model);
        }
        $form->setRouteResolver(fn () => $route);

        return $form;
    }

    /**
     * The form's validation rules as readable strings (enum rules list their allowed values), for schema discovery.
     *
     * @param  class-string<FormRequest>  $class
     * @return array<string, string>
     */
    protected function describeRules(string $class, Request $request): array
    {
        $form = $this->unvalidatedForm($class, [], $request);

        return collect(method_exists($form, 'rules') ? $form->rules() : [])
            ->map(fn ($rules): string => collect(is_array($rules) ? $rules : explode('|', (string) $rules))
                ->map(fn ($rule): ?string => match (true) {
                    is_string($rule) => $rule,
                    $rule instanceof Enum => 'in:'.implode(',', array_map(fn ($case): string => (string) $case->value, (fn () => $this->type::cases())->call($rule))),
                    $rule instanceof \Stringable => (string) $rule,
                    default => null,
                })
                ->filter()
                ->implode('|'))
            ->all();
    }

    /**
     * Runs the save in a transaction. A dry run performs the real save (so service checks such as season overlaps
     * run too) and rolls it back; domain errors come back as tool errors.
     *
     * @param  Closure(): ResponseFactory  $save
     */
    protected function saveOrPreview(bool $dryRun, Closure $save): ResponseFactory|Response
    {
        DB::beginTransaction();

        try {
            $response = $save();
        } catch (DomainValidationException $e) {
            DB::rollBack();

            return Response::error($e->getMessage());
        } catch (\Throwable $e) {
            DB::rollBack();

            throw $e;
        }

        $dryRun ? DB::rollBack() : DB::commit();

        return $response;
    }

    /**
     * @param  array<string, mixed>  $extra
     */
    protected function savedResponse(string $type, Model $model, bool $created, bool $dryRun, array $extra = []): ResponseFactory
    {
        return Response::structured([
            'ok' => true,
            'dry_run' => $dryRun,
            'message' => $dryRun ? 'Valid: this would succeed. Nothing was saved; call again with dry_run false to save.' : 'Saved.',
            'action' => $created ? 'created' : 'updated',
            'type' => $type,
            'id' => $model->getKey(),
            ...$extra,
        ]);
    }
}
