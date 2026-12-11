<?php

namespace App\Repositories\Contracts;

use App\Models\Offer;
use Illuminate\Database\Eloquent\Collection;

/**
 * @extends BaseRepositoryInterface<Offer>
 */
interface OfferRepositoryInterface extends BaseRepositoryInterface
{
    /**
     * @return Collection<int, Offer>
     */
    public function ordered(): Collection;

    /**
     * Active offers inside their date window, in display order.
     *
     * @return Collection<int, Offer>
     */
    public function live(): Collection;

    public function nextSort(): int;
}
