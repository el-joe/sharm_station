<?php

namespace App\Repositories\Eloquent;

use App\Models\Offer;
use App\Repositories\Contracts\OfferRepositoryInterface;
use Illuminate\Database\Eloquent\Collection;

/**
 * @extends BaseRepository<Offer>
 */
class OfferRepository extends BaseRepository implements OfferRepositoryInterface
{
    protected function model(): string
    {
        return Offer::class;
    }

    public function ordered(): Collection
    {
        return $this->query()->ordered()->get();
    }

    public function live(): Collection
    {
        return $this->query()->live()->ordered()->get();
    }

    public function nextSort(): int
    {
        return (int) $this->query()->max('sort') + 1;
    }
}
