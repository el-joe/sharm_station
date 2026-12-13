<?php

namespace App\Services;

use App\DTOs\Addon\AddonData;
use App\Models\Addon;
use App\Repositories\Contracts\AddonRepositoryInterface;
use App\Services\Content\WebsiteRevalidator;
use Illuminate\Database\Eloquent\Builder;

/**
 * Reusable add-ons library (SRS 3.5).
 */
class AddonService
{
    public function __construct(private readonly AddonRepositoryInterface $addons, private readonly WebsiteRevalidator $website) {}

    /**
     * @return Builder<Addon>
     */
    public function adminQuery(): Builder
    {
        return $this->addons->adminQuery();
    }

    public function create(AddonData $data): Addon
    {
        $addon = $this->addons->create($data->toAttributes());
        $this->website->revalidate(WebsiteRevalidator::catalogueTags());

        return $addon;
    }

    public function update(Addon $addon, AddonData $data): Addon
    {
        $addon = $this->addons->update($addon, $data->toAttributes());
        $this->website->revalidate(WebsiteRevalidator::catalogueTags());

        return $addon;
    }

    /**
     * Bookings keep a copy of the add-on name and price, so deleting only detaches it from products.
     */
    public function delete(Addon $addon): void
    {
        $this->addons->delete($addon);
        $this->website->revalidate(WebsiteRevalidator::catalogueTags());
    }
}
