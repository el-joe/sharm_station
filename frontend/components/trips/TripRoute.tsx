import { RouteEmbed } from "@/components/map/RouteEmbed";
import { buttonClasses } from "@/components/ui/Button";
import type { RouteStop } from "@/lib/api/types";
import { directionsUrl, routeUrl, type LatLng } from "@/lib/maps/urls";
import { cn } from "@/lib/utils";
import { ExternalLink, Flag, MapPin, Navigation } from "lucide-react";
import { useTranslations } from "next-intl";

const KIND_ICON = { pickup: MapPin, stop: Navigation, dropoff: Flag } as const;

/**
 * The trip route: the driving route through every stop with coordinates on a map, then the stops in order
 * (pick-up / meeting point, visits, drop-off) as a stepper, horizontal from md up.
 */
export function TripRoute({ stops }: { stops: RouteStop[] }) {
  const t = useTranslations("trip");
  const tm = useTranslations("map");
  const located = stops.filter((s) => s.lat != null && s.lng != null);
  const points: LatLng[] = located.map((s) => ({ lat: Number(s.lat), lng: Number(s.lng) }));
  const first = stops[0];
  const last = stops[stops.length - 1];

  return (
    <div className="overflow-hidden rounded-card border border-ink-100 bg-white shadow-card">
      {points.length >= 2 && (
        <RouteEmbed points={points} names={located.map((s) => s.name)} label={tm("routeLabel", { from: first.name, to: last.name })} className="h-72 md:h-96" />
      )}
      <div className="p-5 md:p-6">
        <p className="text-xs font-semibold tracking-wide text-ink-500 uppercase">{t("routeStops", { count: stops.length })}</p>
        <ol className="mt-4 flex flex-col gap-0 md:flex-row md:gap-4">
          {stops.map((stop, i) => {
            const Icon = KIND_ICON[stop.kind] ?? Navigation;
            const isLast = i === stops.length - 1;
            return (
              <li key={`${i}-${stop.name}`} className="relative flex gap-3 pb-5 last:pb-0 md:flex-1 md:flex-col md:pb-0">
                {!isLast && (
                  <span
                    aria-hidden
                    className="absolute top-10 left-5 h-[calc(100%-2.5rem)] border-l-2 border-dashed border-primary-200 md:top-5 md:left-12 md:h-0 md:w-[calc(100%-2rem)] md:border-t-2 md:border-l-0"
                  />
                )}
                {/* Same number and colour as the stop's pin on the map: ends orange, stops in between navy. */}
                <span
                  className={cn(
                    "relative z-10 flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white shadow-card ring-4 ring-white",
                    i === 0 || isLast ? "bg-cta-600" : "bg-primary-700",
                  )}
                >
                  {i + 1}
                </span>
                <div className="pt-1 md:pt-0">
                  <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-ink-500 uppercase">
                    <Icon className="size-3.5" aria-hidden /> {t(`routeKinds.${stop.kind}`)}
                  </p>
                  <p className="font-semibold text-ink-900">{stop.name}</p>
                </div>
              </li>
            );
          })}
        </ol>
        {points.length > 0 && (
          <div className="mt-6 flex flex-wrap gap-3 border-t border-ink-100 pt-5">
            <a href={directionsUrl(points[0])} target="_blank" rel="noopener noreferrer" className={buttonClasses("cta", "sm", "h-11")}>
              <Navigation className="size-4" aria-hidden /> {t("directionsToPickup")}
            </a>
            {points.length >= 2 && (
              <a href={routeUrl(points)} target="_blank" rel="noopener noreferrer" className={buttonClasses("outline", "sm", "h-11")}>
                {t("openRoute")} <ExternalLink className="size-4" aria-hidden />
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
