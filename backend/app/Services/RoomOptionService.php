<?php

namespace App\Services;

use App\DTOs\Room\RoomOptionData;
use App\Enums\ActivityAction;
use App\Models\RoomOption;
use App\Models\Trip;
use App\Repositories\Contracts\RoomOptionRepositoryInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;

/**
 * Admin management of the cabins of Nile trips (SRS 7.1). Multi-day trips and package stages offer the
 * hotels of their destination (accommodation catalogue) instead.
 */
class RoomOptionService
{
    public function __construct(
        private readonly RoomOptionRepositoryInterface $options,
        private readonly ActivityLogger $activity,
    ) {}

    /**
     * @return Collection<int, RoomOption>
     */
    public function forOwner(Trip $owner): Collection
    {
        return $this->options->forOwner($owner);
    }

    /**
     * Only Nile trips with a night sell their own cabins.
     */
    public function supports(Trip $owner): bool
    {
        return $owner->offersCabins();
    }

    public function create(Trip $owner, RoomOptionData $data): RoomOption
    {
        /** @var RoomOption $option */
        $option = $this->options->create([...$data->toAttributes(), 'owner_type' => $owner->getMorphClass(), 'owner_id' => $owner->getKey()]);
        $this->log(ActivityAction::Created, $option, $owner, 'added');

        return $option;
    }

    public function update(RoomOption $option, RoomOptionData $data): RoomOption
    {
        $this->options->update($option, $data->toAttributes());
        $this->log(ActivityAction::Updated, $option, $option->owner, 'updated');

        return $option;
    }

    public function delete(RoomOption $option): void
    {
        $owner = $option->owner;
        $this->options->delete($option);
        $this->log(ActivityAction::Deleted, $option, $owner, 'removed');
    }

    private function log(ActivityAction $action, RoomOption $option, ?Model $owner, string $verb): void
    {
        $product = $owner instanceof Trip ? (string) $owner->title : 'product';
        $this->activity->log($action, $owner ?? $option, "Optional room “{$option->label()}” {$verb} on {$product}", ['room_option_id' => $option->id]);
    }
}
