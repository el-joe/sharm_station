<?php

namespace App\Models\Concerns;

use App\Services\SlugRedirectService;
use Illuminate\Database\Eloquent\Model;

/**
 * Keeps former slugs as 301 redirects when the slug changes (SRS 15.3).
 */
trait RecordsSlugRedirects
{
    public static function bootRecordsSlugRedirects(): void
    {
        static::updated(function (Model $model): void {
            // A former Italian slug redirects too; the first one replaced the English slug in Italian URLs.
            foreach (['slug', 'slug_it'] as $column) {
                if ($model->wasChanged($column) && filled($model->getOriginal($column))) {
                    app(SlugRedirectService::class)->record($model, (string) $model->getOriginal($column), $model->localizedSlug($column === 'slug' ? 'en' : 'it'));
                }
            }
        });
    }

    /**
     * Slug of the product's URL in a language: the Italian slug when there is one, else the English slug.
     */
    public function localizedSlug(?string $locale = null): string
    {
        $own = ($locale ?? app()->getLocale()) === 'it' ? $this->getAttribute('slug_it') : null;

        return (string) ($own ?: $this->getAttribute('slug'));
    }

    /**
     * @return array{en: string, it: string}
     */
    public function slugs(): array
    {
        return ['en' => $this->localizedSlug('en'), 'it' => $this->localizedSlug('it')];
    }
}
