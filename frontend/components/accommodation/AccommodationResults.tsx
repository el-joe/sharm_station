"use client";

import { MapView } from "@/components/map/MapView";
import { hasCoords, type MapPlace } from "@/components/map/types";
import type { PropertySummary } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { Check } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo, useState, type ReactNode } from "react";
import { PropertyCard } from "./PropertyCard";
import { noon } from "./property";

type View = "list" | "map";

/**
 * Property results of the Accommodation page with a List / Map toggle (?view=map). The list shows one PropertyCard
 * per property (its rooms always grouped under it); the map has one marker per property priced from its cheapest
 * bookable room, next to property tiles (Figma 126:30934). The header carries the results summary, the sort menu
 * (`toolbar`) and the toggle; `empty` replaces the results when nothing matches.
 */
export function AccommodationResults({
  properties,
  nights,
  party,
  query,
  initialView,
  total,
  stay,
  toolbar,
  empty,
  footer,
}: {
  properties: PropertySummary[];
  nights?: number;
  party: { adults: number; children: number };
  query: Record<string, string>;
  initialView: View;
  total: number;
  stay?: { check_in: string; check_out: string; nights: number };
  toolbar?: ReactNode;
  empty?: ReactNode;
  footer?: ReactNode;
}) {
  const t = useTranslations("accommodation");
  const format = useFormatter();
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

  const summary = [
    t("results", { count: total }),
    stay ? format.dateTimeRange(noon(stay.check_in), noon(stay.check_out), { day: "numeric", month: "long" }) : null,
    stay ? t("nights", { count: stay.nights }) : null,
  ].filter(Boolean).join(" · ");
  const views: { value: View; label: string }[] = [
    { value: "list", label: t("viewList") },
    { value: "map", label: t("viewMap") },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-ink-700" role="status" data-testid="results-summary">
          {summary}
          {view === "map" && properties.length > 0 && <> · {t("showingMap")}</>}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {properties.length > 0 && toolbar}
          <div role="radiogroup" aria-label={t("viewLabel")} className="flex items-center gap-2">
            {views.map((o) => {
              const active = o.value === view;
              return (
                <button
                  key={o.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => change(o.value)}
                  className={cn(
                    "inline-flex items-center gap-1 font-semibold transition-colors",
                    active ? "h-8 rounded-pill bg-primary-100 px-3 text-sm text-primary-700" : "h-10 rounded-control border border-primary-700 bg-white px-4 text-primary-700 hover:bg-primary-100",
                  )}
                >
                  {o.label}
                  {active && <Check className="size-3.5" aria-hidden />}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      {properties.length === 0 ? (
        empty
      ) : view === "list" ? (
        <ul className="flex flex-col gap-6">
          {properties.map((p) => (
            <li key={p.id}>
              <PropertyCard property={p} nights={nights} party={party} query={query} onShowMap={showOnMap} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
          <div className="order-2 lg:order-1">
            <h2 className="sr-only">{t("mapListTitle")}</h2>
            <ul className="flex flex-col gap-4">
              {properties.map((p) => {
                const id = `building-${p.slug}`;
                return (
                  <li key={p.id} onMouseEnter={() => setActive(id)} onMouseLeave={() => setActive(null)} onFocus={() => setActive(id)} onBlur={() => setActive(null)}>
                    <PropertyCard variant="tile" property={p} nights={nights} party={party} query={query} onShowMap={(slug) => setActive(`building-${slug}`)} className={cn(active === id && "ring-2 ring-primary-500")} />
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
      {properties.length > 0 && footer}
    </div>
  );
}
