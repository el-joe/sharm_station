<?php

namespace App\Repositories\Contracts;

use App\Models\HeroSlide;
use Illuminate\Database\Eloquent\Collection;

/**
 * @extends BaseRepositoryInterface<HeroSlide>
 */
interface HeroSlideRepositoryInterface extends BaseRepositoryInterface
{
    /**
     * @return Collection<int, HeroSlide>
     */
    public function ordered(bool $activeOnly = false): Collection;

    public function nextSort(): int;

    /**
     * @param  list<int>  $ids  slide ids in their new order
     */
    public function reorder(array $ids): void;
}
