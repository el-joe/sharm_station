<?php

namespace App\Repositories\Eloquent;

use App\Models\HeroSlide;
use App\Repositories\Contracts\HeroSlideRepositoryInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

/**
 * @extends BaseRepository<HeroSlide>
 */
class HeroSlideRepository extends BaseRepository implements HeroSlideRepositoryInterface
{
    protected function model(): string
    {
        return HeroSlide::class;
    }

    public function ordered(bool $activeOnly = false): Collection
    {
        return $this->query()->when($activeOnly, fn ($query) => $query->where('is_active', true))->ordered()->get();
    }

    public function nextSort(): int
    {
        return (int) $this->query()->max('sort') + 1;
    }

    public function reorder(array $ids): void
    {
        DB::transaction(function () use ($ids): void {
            foreach (array_values($ids) as $sort => $id) {
                $this->query()->whereKey($id)->update(['sort' => $sort]);
            }
        });
    }
}
