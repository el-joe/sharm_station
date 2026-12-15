"use client";

import { useGoogleMapsConsent } from "@/lib/consent";
import { routeEmbedUrl, type LatLng } from "@/lib/maps/urls";
import { cn } from "@/lib/utils";
import { useLocale } from "next-intl";
import { useMapProvider } from "@/lib/maps/provider";
import { FreeMap } from "./FreeMap";
import { MapConsentPlaceholder } from "./MapConsent";

/**
 * Route through `points`: on the free map, numbered pins joined by a line; on Google Maps, the driving route in an
 * iframe (Embed API with a key, keyless otherwise) behind the cookie consent.
 */
/** `names` label the numbered pins of the free map, in order. */
export function RouteEmbed({ points, names, label, className }: { points: LatLng[]; names: string[]; label: string; className?: string }) {
  const locale = useLocale();
  const consent = useGoogleMapsConsent();
  const free = useMapProvider() === "osm";
  return (
    <div className={cn("relative bg-ink-100", className)} role="region" aria-label={label}>
      {free ? (
        <FreeMap route places={points.map((p, i) => ({ id: String(i), ...p, title: `${i + 1}. ${names[i] ?? ""}`, kind: "trip" }))} />
      ) : consent === "allowed" ? (
        <iframe
          src={routeEmbedUrl(points, locale)}
          title={label}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          allowFullScreen
          className="absolute inset-0 size-full border-0"
        />
      ) : (
        <MapConsentPlaceholder pending={consent === "pending"} />
      )}
    </div>
  );
}
