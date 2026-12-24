<?php

namespace App\Http\Requests\Concerns;

/**
 * Reads <x-admin.duration>: an amount in "{field}" with its unit (hours in one unit) in "{field}_unit".
 */
trait ConvertsDurations
{
    /**
     * Replaces each posted amount by its number of hours, which is what the rules check and the column stores.
     */
    protected function mergeHours(string ...$fields): void
    {
        foreach ($fields as $field) {
            if ($this->has("{$field}_unit") && is_numeric($this->input($field))) {
                $this->merge([$field => (int) round((float) $this->input($field) * max(1, (int) $this->input("{$field}_unit")))]);
            }
        }
    }
}
