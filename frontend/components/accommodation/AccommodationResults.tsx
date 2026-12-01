"use client";

import { MapView } from "@/components/map/MapView";
import { hasCoords, type MapPlace } from "@/components/map/types";
import { AppImage } from "@/components/ui/AppImage";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Link } from "@/i18n/navigation";
import type { PropertySummary } from "@/lib/api/types";
import { Price } from "@/lib/currency";
import { cn } from "@/lib/utils";
import { MapPin } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { PropertyCard, PropertyStars } from "./PropertyCard";
import { ReviewScore } from "./ReviewScore";

type View = "list" | "map";

/**
 * Property results of the Accommodation page with a List / Map toggle (?view=map). The list shows one PropertyCard
 * per property (its rooms always grouped under it); the map has one marker per property priced from its cheapest
 * bookable room, next to compact property rows.
 */
export function AccommodationResults({
  properties,
  nights,
  party,
  query,
  initialView,
}: {
  properties: PropertySummary[];
  nights?: number;
  party: { adults: number; children: number };
  query: Record<string, string>;
  initialView: View;
}) {
  const t = useTranslations("accommodation");
  const [view, setView] = useState<View>(initialView);
  const [active, setActive] = useState<string | null>(null);

  const change = (next: View) => {
    setView(next);
    const url = new URL(window.location.href);
    if (next === "map") url.searchParams.set("view", "map");
    else url.searchParams.delete("view");
    window.history.replaceState(window.history.state, "", url);
  };

  const showOnMap = (slug: string) => {
    change("map");
    setActive(`building-${slug}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const qs = useMemo(() => {
    const s = new URLSearchParams(query).toString();
    return s ? `?${s}` : "";
  }, [query]);

  const places = useMemo<MapPlace[]>(
    () =>
      properties
        .filter((p) => hasCoords(p.lat, p.lng))
        .map((p) => ({
          id: `building-${p.slug}`,
          kind: "building" as const,
          lat: p.lat!,
          lng: p.lng!,
          title: p.name,
          subtitle: p.available_count > 0 ? p.location : `${p.location ? `${p.location} · ` : ""}${t("groupNoneAvailable")}`,
          priceEur: p.available_count > 0 ? p.from_price : null,
          links: [{ label: t("seeProperty", { name: p.name }), href: `/buildings/${p.slug}${qs}`, priceEur: p.available_count > 0 ? p.from_price : null }],
        })),
    [properties, qs, t],
  );

  const unmapped = properties.filter((p) => !hasCoords(p.lat, p.lng)).length;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex justify-end">
        <SegmentedControl
          label={t("viewLabel")}
          value={view}
          onChange={change}
          options={[
            { value: "list", label: t("viewList") },
            { value: "map", label: t("viewMap") },
          ]}
          className="w-full max-w-xs"
        />
      </div>
      {view === "list" ? (
        <ul className="flex flex-col gap-6">
          {properties.map((p) => (
            <li key={p.id}>
              <PropertyCard property={p} nights={nights} party={party} query={query} onShowMap={showOnMap} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)]">
          <div className="order-2 lg:order-1">
            <h2 className="sr-only">{t("mapListTitle")}</h2>
            <ul className="flex flex-col gap-3 lg:max-h-[calc(100vh-180px)] lg:overflow-y-auto lg:p-1 lg:pe-2">
              {properties.map((p) => {
                const id = `building-${p.slug}`;
                return (
                  <li key={p.id} onMouseEnter={() => setActive(id)} onMouseLeave={() => setActive(null)} onFocus={() => setActive(id)} onBlur={() => setActive(null)}>
                    <PropertyRow property={p} query={query} className={cn(active === id && "ring-2 ring-primary-500")} />
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="order-1 lg:sticky lg:top-32 lg:order-2 lg:self-start">
            <MapView places={places} label={t("mapLabel")} list="sr-only" activeId={active} className="h-[60vh] min-h-[320px] md:h-[60vh] lg:h-[calc(100vh-180px)]" />
            {unmapped > 0 && <p className="mt-2 text-sm text-ink-500">{t("mapUnmapped", { count: unmapped })}</p>}
          </div>
        </div>
      )}
    </div>
  );
}

/** Compact property row next to the map. */
function PropertyRow({ property: p, query, className }: { property: PropertySummary; query: Record<string, string>; className?: string }) {
  const t = useTranslations("property");
  const ta = useTranslations("accommodation");
  return (
    <article className={cn("relative flex gap-3 rounded-card border border-ink-100 bg-white p-2 shadow-card", className)} data-testid="property-row">
      <div className="relative size-24 shrink-0 overflow-hidden rounded-image bg-ink-100">
        <AppImage src={p.image.url} alt="" fill sizes="96px" className="object-cover" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1 py-1 pe-1">
        <h3 className="flex flex-wrap items-center gap-x-2 font-semibold text-ink-900">
          <Link href={{ pathname: `/buildings/${p.slug}`, query }} className="after:absolute after:inset-0 after:rounded-card">{p.name}</Link>
          <PropertyStars stars={p.stars} />
        </h3>
        <p className="inline-flex items-center gap-1 text-sm text-ink-700"><MapPin className="size-4 shrink-0" aria-hidden /><span className="truncate">{p.location}</span> · {p.type_label}</p>
        <div className="mt-auto flex items-end justify-between gap-2">
          {p.available_count > 0 && p.from_price != null ? (
            <p className="text-sm text-ink-700">{t("from")} <Price amount={p.from_price} className="text-lg font-semibold text-ink-900" /> / {t("night")}</p>
          ) : (
            <p className="text-sm font-medium text-error">{ta("groupNoneAvailable")}</p>
          )}
          {p.google?.rating != null && <ReviewScore rating={p.google.rating} total={p.google.total} compact />}
        </div>
      </div>
    </article>
  );
}
