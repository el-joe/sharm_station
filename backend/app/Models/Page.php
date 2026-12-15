<?php

namespace App\Models;

use App\Enums\PageSlug;
use App\Models\Concerns\HasTranslations;
use App\Models\Concerns\LogsActivity;
use Database\Factories\PageFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

/**
 * Static website page with a fixed slug (about, booking terms, privacy, cancellation policy, cookie policy).
 * "body" holds sanitized HTML per locale; "seo" holds {locale: {title, description}}.
 */
#[Fillable(['slug', 'title', 'intro', 'body', 'seo'])]
class Page extends Model
{
    /** @use HasFactory<PageFactory> */
    use HasFactory, HasTranslations, LogsActivity;

    /**
     * @var list<string>
     */
    protected array $translatable = ['title', 'intro', 'body', 'seo'];

    /**
     * Plain text of the "Cancellation policy" page in the current locale (products can use it instead of their own text).
     */
    public static function cancellationPolicyText(): ?string
    {
        return once(function (): ?string {
            $page = static::query()->where('slug', PageSlug::CancellationPolicy->value)->first();
            $text = $page === null ? '' : trim(html_entity_decode(strip_tags(str_replace(['</p>', '<br>', '<br/>', '<br />', '</li>', '</h1>', '</h2>', '</h3>', '</h4>', '</div>'], "\n", (string) ($page->body ?: $page->intro))), ENT_QUOTES));

            return $text === '' ? null : (string) preg_replace("/\n{3,}/", "\n\n", $text);
        });
    }

    public function pageSlug(): ?PageSlug
    {
        return PageSlug::tryFrom($this->slug);
    }
}
