<?php

namespace App\Models\Concerns;

use App\Services\Content\WebsiteRevalidator;

/**
 * Refreshes the website's catalogue caches after the model is saved or deleted, from the admin panel, a booking or MCP.
 */
trait RevalidatesWebsite
{
    public static function bootRevalidatesWebsite(): void
    {
        $refresh = fn () => app(WebsiteRevalidator::class)->revalidate(WebsiteRevalidator::catalogueTags());
        static::saved($refresh);
        static::deleted($refresh);
    }
}
