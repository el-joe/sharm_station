<?php

namespace App\Services;

use App\Models\Trip;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

/**
 * Admin image uploads for catalogue models. Files go to the public disk and the column stores "/storage/<path>",
 * which the website serves from the API origin. Seeded site paths (/images/...) and absolute URLs are left alone.
 */
class MediaService
{
    public const DISK = 'public';

    private const PREFIX = '/storage/';

    /**
     * Validation rules for an image column edited with <x-admin.image-upload name="{column}">.
     *
     * @return array<string, list<string>>
     */
    public static function rules(string $column): array
    {
        return [
            "{$column}_file" => ['nullable', 'image', 'mimes:jpeg,png,webp', 'max:5120'],
            "remove_{$column}" => ['nullable', 'boolean'],
        ];
    }

    /**
     * Rules for <x-admin.gallery-upload>: kept photos in display order with their alt text, plus new files.
     *
     * @return array<string, list<string>>
     */
    public static function galleryRules(): array
    {
        return [
            'gallery_present' => ['nullable', 'boolean'],
            'gallery' => ['nullable', 'array'],
            'gallery_known' => ['nullable', 'array'],
            'gallery_known.*' => ['integer'],
            'gallery.*.key' => ['required', 'integer'],
            'gallery.*.alt' => ['nullable', 'array'],
            'gallery.*.alt.*' => ['nullable', 'string', 'max:160'],
            'gallery_new' => ['nullable', 'array'],
            'gallery_new.*.alt.*' => ['nullable', 'string', 'max:160'],
            'gallery_files' => ['nullable', 'array', 'max:20'],
            'gallery_files.*' => ['image', 'mimes:jpeg,png,webp', 'max:5120'],
        ];
    }

    /**
     * Request keys the gallery editor posts; they are applied after the save, never mass-assigned.
     *
     * @return list<string>
     */
    public static function galleryKeys(): array
    {
        return ['gallery_present', 'gallery_known', 'gallery', 'gallery_new', 'gallery_files'];
    }

    /**
     * URL an admin page can show for a stored value.
     */
    public static function previewUrl(?string $path): ?string
    {
        // Seeded placeholders do not exist anywhere: the website swaps them for stock photos.
        if ($path === null || $path === '' || str_contains($path, '/placeholders/')) {
            return null;
        }

        if (str_starts_with($path, 'http')) {
            return $path;
        }

        $origin = str_starts_with($path, self::PREFIX) ? config('app.url') : config('app.frontend_url');

        return rtrim((string) $origin, '/').'/'.ltrim($path, '/');
    }

    /**
     * Applies "{column}_file" (replace) or "remove_{column}" (clear) from the request to the model, deleting the old upload.
     */
    public function syncImage(Request $request, Model $model, string $column, string $directory): void
    {
        $file = $request->file("{$column}_file");

        if (! $file instanceof UploadedFile && ! $request->boolean("remove_{$column}")) {
            return;
        }

        $previous = $model->getAttribute($column);
        $model->forceFill([$column => $file instanceof UploadedFile ? $this->store($file, $directory) : null])->save();
        $this->delete($previous);
    }

    /**
     * Trip gallery (trip_media rows, keyed by id): with the editor posted, keeps its rows in their order and deletes the rest; uploads are always appended.
     */
    public function syncTripGallery(Request $request, Trip $trip): void
    {
        $sort = 0;

        if ($request->boolean('gallery_present')) {
            $posted = $this->postedRows($request);

            $known = $this->knownKeys($request);

            foreach ($trip->media()->get() as $media) {
                if (in_array($media->id, $known, true) && ! isset($posted[$media->id])) {
                    $this->delete($media->path);
                    $media->delete();
                }
            }

            foreach ($posted as $id => $alt) {
                $trip->media()->whereKey($id)->first()?->fill(['alt' => $alt, 'sort' => ++$sort])->save();
            }
        } else {
            $sort = (int) $trip->media()->max('sort');
        }

        foreach ($this->uploads($request) as $index => $file) {
            $trip->media()->create(['path' => $this->store($file, "trips/{$trip->id}"), 'alt' => $this->altText($request->input("gallery_new.{$index}.alt")), 'sort' => ++$sort]);
        }
    }

    /**
     * JSON "gallery" column (list keyed by position): same contract as the trip gallery.
     */
    public function syncGallery(Request $request, Model $model, string $directory): void
    {
        $current = array_values((array) $model->getAttribute('gallery'));
        // Without the editor on the page every photo is kept as it is.
        $posted = $request->boolean('gallery_present') ? $this->postedRows($request) : array_map(fn (array $item) => $item['alt'] ?? null, $current);
        $gallery = [];

        foreach ($posted as $index => $alt) {
            if (isset($current[$index]['path'])) {
                $gallery[] = ['path' => $current[$index]['path'], 'alt' => $alt];
            }
        }

        // Photos the submitted page never showed (added after it was opened) are kept, after the ones it ordered.
        $unknown = $request->boolean('gallery_present') ? array_diff_key($current, array_flip($this->knownKeys($request))) : [];
        foreach ($unknown as $item) {
            $gallery[] = $item;
        }

        if (! $request->boolean('gallery_present') && $this->uploads($request) === []) {
            return;
        }

        foreach ($this->uploads($request) as $index => $file) {
            $gallery[] = ['path' => $this->store($file, $directory), 'alt' => $this->altText($request->input("gallery_new.{$index}.alt"))];
        }

        $model->forceFill(['gallery' => $gallery ?: null])->save();

        foreach ($current as $index => $item) {
            if (! isset($posted[$index]) && ! isset($unknown[$index])) {
                $this->delete($item['path'] ?? null);
            }
        }
    }

    /**
     * Admin editor rows for a gallery: key, preview URL and alt translations.
     *
     * @return list<array{key: int, url: string|null, alt: array<string, string>}>
     */
    public static function editorRows(Model $model): array
    {
        if ($model instanceof Trip) {
            return $model->media->map(fn ($media): array => [
                'key' => $media->id, 'url' => self::previewUrl($media->path), 'alt' => (array) $media->getTranslations('alt'),
            ])->all();
        }

        return collect((array) $model->getAttribute('gallery'))->values()->map(fn (array $item, int $index): array => [
            'key' => $index, 'url' => self::previewUrl($item['path'] ?? null), 'alt' => (array) ($item['alt'] ?? []),
        ])->all();
    }

    /**
     * API shape shared with trips: [{path, alt}], alt in the request locale (English fallback).
     *
     * @param  list<array{path: string, alt?: array<string, string>|null}>|null  $gallery
     * @return list<array{path: string, alt: string|null}>
     */
    public static function present(?array $gallery): array
    {
        $locale = app()->getLocale();

        return array_values(array_map(fn (array $item): array => [
            'path' => $item['path'],
            'alt' => ($item['alt'][$locale] ?? null) ?: ($item['alt']['en'] ?? null),
        ], $gallery ?? []));
    }

    /**
     * Photos the submitted page showed. Only these can be removed by leaving them out, so a page opened before photos
     * were added (an old tab, the browser's back button) cannot delete them.
     *
     * @return list<int>
     */
    private function knownKeys(Request $request): array
    {
        return array_map(intval(...), (array) $request->input('gallery_known', []));
    }

    /**
     * Posted gallery rows in display order: key => alt translations (null when empty).
     *
     * @return array<int, array<string, string>|null>
     */
    private function postedRows(Request $request): array
    {
        $rows = [];

        foreach ((array) $request->input('gallery', []) as $row) {
            $rows[(int) $row['key']] = $this->altText($row['alt'] ?? null);
        }

        return $rows;
    }

    /**
     * Alt translations as stored: empty languages dropped, null when none is left.
     *
     * @return array<string, string>|null
     */
    private function altText(mixed $alt): ?array
    {
        return array_filter((array) $alt, fn ($text): bool => filled($text)) ?: null;
    }

    /**
     * New files by their position in the file input, which is also the key of their alt text in "gallery_new".
     *
     * @return array<int, UploadedFile>
     */
    private function uploads(Request $request): array
    {
        return array_filter((array) $request->file('gallery_files', []), fn ($file): bool => $file instanceof UploadedFile);
    }

    public function store(UploadedFile $file, string $directory): string
    {
        return self::PREFIX.$file->store($directory, self::DISK);
    }

    /**
     * Deletes an uploaded file; seeded paths and external URLs are not ours to delete.
     */
    public function delete(?string $path): void
    {
        if ($path !== null && str_starts_with($path, self::PREFIX)) {
            Storage::disk(self::DISK)->delete(substr($path, strlen(self::PREFIX)));
        }
    }
}
