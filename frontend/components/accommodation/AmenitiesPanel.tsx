"use client";

import type { AmenityItem } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { ChevronDown, Sparkles, Star } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { AmenityIcon } from "./AmenityIcon";

/** Display order of the groups in the full list (backend App\Models\Amenity::CATEGORIES). */
const CATEGORIES = ["internet", "transport", "food", "wellness", "activities", "room", "services", "accessibility", "general"];

function Tile({ item }: { item: AmenityItem }) {
  return (
    <li
      className={cn(
        "flex min-h-[78px] flex-col items-center justify-center gap-2 rounded-card border px-3 py-3 text-center",
        item.featured ? "border-primary-500/30 bg-gradient-to-br from-primary-100/80 via-white to-brand-100/70" : "border-transparent bg-ink-100/50",
      )}
    >
      <span className={cn("grid size-8 shrink-0 place-items-center rounded-full", item.featured ? "bg-primary-700 text-white" : "bg-brand-100/80 text-primary-700")}>
        <AmenityIcon icon={item.icon} className="size-4" />
      </span>
      <span className={cn("text-sm leading-snug", item.featured ? "font-semibold text-ink-900" : "font-medium text-ink-700")}>{item.label}</span>
    </li>
  );
}

/**
 * "Popular amenities" card of the building and room pages: top features first (highlighted), the first `limit`
 * tiles, then "Show all" opens the full list grouped by category.
 */
export function AmenitiesPanel({ items, id, limit = 10, gridClassName = "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5", className }: { items: AmenityItem[]; id?: string; limit?: number; gridClassName?: string; className?: string }) {
  const t = useTranslations("amenities");
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const sorted = [...items.filter((a) => a.featured), ...items.filter((a) => !a.featured)];
  const featured = items.filter((a) => a.featured).length;
  const grid = cn("grid gap-3", gridClassName);
  const groups = CATEGORIES.map((c) => ({ c, list: sorted.filter((a) => (CATEGORIES.includes(a.category) ? a.category : "general") === c) })).filter((g) => g.list.length);

  return (
    <section id={id} aria-labelledby={titleId} className={cn("scroll-mt-40 rounded-card border border-ink-100 bg-white p-5 shadow-card md:p-6", className)}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id={titleId} className="flex items-center gap-3 font-display text-xl font-semibold text-ink-900">
          <span className="grid size-9 place-items-center rounded-full bg-ink-100 text-primary-700"><Sparkles className="size-[18px]" aria-hidden /></span>
          {t("title")}
        </h2>
        {featured > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-pill border border-brand-500/40 bg-brand-100 px-3 py-1 text-sm font-semibold text-brand-700">
            <Star className="size-3.5 fill-current" aria-hidden />
            {t("topFeatures", { count: featured })}
          </span>
        )}
      </div>

      {open ? (
        <div className="flex flex-col gap-5">
          {groups.map(({ c, list }) => (
            <div key={c}>
              <h3 className="mb-3 font-display text-lg font-semibold text-ink-900">{t(`categories.${c}`)}</h3>
              <ul className={grid}>{list.map((a) => <Tile key={a.code} item={a} />)}</ul>
            </div>
          ))}
        </div>
      ) : (
        <ul className={grid}>{sorted.slice(0, limit).map((a) => <Tile key={a.code} item={a} />)}</ul>
      )}

      {items.length > limit && (
        <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="mx-auto mt-5 flex items-center gap-2 rounded-pill px-4 py-2 font-semibold text-primary-700 hover:bg-primary-100">
          <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden />
          {open ? t("showFewer") : t("showAll", { count: items.length })}
        </button>
      )}
    </section>
  );
}
