<?php

namespace App\Services;

use App\DTOs\ChildPolicy\ChildPolicyData;
use App\Enums\ActivityAction;
use App\Models\ChildPolicy;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;

/**
 * Children policy of a product (trip, package, building or room): the policy row and its age ranges, saved together.
 * Rooms without their own policy use their building's.
 */
class ChildPolicyService
{
    public function __construct(
        private readonly ActivityLogger $activity,
    ) {}

    public function save(Model $owner, ChildPolicyData $data): ChildPolicy
    {
        return DB::transaction(function () use ($owner, $data): ChildPolicy {
            /** @var ChildPolicy $policy */
            $policy = ChildPolicy::query()->updateOrCreate(
                ['owner_type' => $owner->getMorphClass(), 'owner_id' => $owner->getKey()],
                $data->policyAttributes(),
            );

            $policy->bands()->delete();
            $policy->bands()->createMany(array_map(fn (array $band): array => [...$band, 'discount_type' => $band['discount_type']->value], $data->bands));

            $this->activity->log(ActivityAction::Updated, $owner, 'Children policy saved', ['bands' => count($data->bands), 'adult_from_age' => $data->adultFromAge]);

            return $policy->load('bands');
        });
    }

    /**
     * Removes a room's own policy so it falls back to its building's.
     */
    public function remove(Model $owner): void
    {
        ChildPolicy::query()->where('owner_type', $owner->getMorphClass())->where('owner_id', $owner->getKey())->delete();
    }
}
