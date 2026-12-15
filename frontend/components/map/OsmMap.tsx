"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useRouter } from "@/i18n/navigation";
import { api } from "@/lib/api/client";
import type { Locale } from "@/lib/api/types";
import { useCurrency } from "@/lib/currency";
import type * as MapLibre from "maplibre-gl";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import type { MapPlace } from "./types";

export interface OsmMapProps {
  places: MapPlace[];
  /** Used when there is no place. */
  center?: [number, number] | null;
  zoom?: number;
  /** Numbered pins joined by the road path, in the order of `places` (trip and transfer routes). */
  route?: boolean;
  activeId?: string | null;
  /** Popup price prefix, e.g. "from". */
  fromLabel?: string;
}

// shortcut: OpenFreeMap's public vector tiles (free, no key); self-host or move to a paid tile plan if traffic grows.
const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
const KIND_COLOURS: Record<MapPlace["kind"], string> = { building: "#e4572e", room: "#e4572e", trip: "#3b5bdb", office: "#070a39" };
const ROUTE_LINE = "#101a5c"; // --color-primary-700
/** Every place name in English, then the Latin-script name, then the local one. */
const ENGLISH_NAME: MapLibre.ExpressionSpecification = ["coalesce", ["get", "name:en"], ["get", "name_en"], ["get", "name:latin"], ["get", "name"]];

function pinElement(colour: string, active: boolean): HTMLElement {
  const el = document.createElement("span");
  el.style.cssText = "display:block;width:30px;height:40px;filter:drop-shadow(0 2px 3px rgb(7 10 57 / .35))";
  el.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="30" height="40" viewBox="0 0 30 40"><path d="M15 1C7.3 1 1 7.2 1 14.9 1 25.3 15 39 15 39s14-13.7 14-24.1C29 7.2 22.7 1 15 1z" fill="${colour}" stroke="${active ? "#3b5bdb" : "#ffffff"}" stroke-width="${active ? 3 : 2}"/><circle cx="15" cy="15" r="5" fill="#fff"/></svg>`;
  return el;
}

function numberElement(n: number, endpoint: boolean, active: boolean): HTMLElement {
  const el = document.createElement("span");
  el.textContent = String(n);
  el.style.cssText = `display:grid;place-items:center;width:34px;height:34px;border-radius:9999px;background:${endpoint ? "var(--color-cta-600)" : "var(--color-primary-700)"};color:#fff;font:700 14px/1 var(--font-inter,system-ui);border:3px solid #fff;box-shadow:0 0 0 ${active ? 3 : 0}px #3b5bdb,0 3px 8px rgb(7 10 57 / .35)`;
  return el;
}

function priceElement(text: string, active: boolean): HTMLElement {
  const el = document.createElement("span");
  el.textContent = text;
  el.style.cssText = `display:grid;place-items:center;height:28px;padding:0 11px;border-radius:9999px;background:${active ? "#1f2f8f" : "#fff"};color:${active ? "#fff" : "#070a39"};border:1px solid ${active ? "#1f2f8f" : "#9aa0b4"};font:600 13px/1 var(--font-inter,system-ui);box-shadow:0 2px 6px rgb(7 10 57 / .2);white-space:nowrap`;
  return el;
}

/** Popup built with DOM APIs, so API texts are never parsed as HTML. */
function popup(place: MapPlace, fromLabel: string, format: (eur: number) => string, go: (href: string) => void): HTMLElement {
  const root = document.createElement("div");
  root.style.cssText = "min-width:180px;font:14px/1.4 var(--font-inter,system-ui)";
  const title = root.appendChild(document.createElement("p"));
  title.textContent = place.title;
  title.style.cssText = "margin:0;font-weight:600;color:#070a39";
  if (place.subtitle) {
    const sub = root.appendChild(document.createElement("p"));
    sub.textContent = place.subtitle;
    sub.style.cssText = "margin:2px 0 0;color:#5b6078";
  }
  for (const link of place.links ?? []) {
    const a = root.appendChild(document.createElement("a"));
    a.href = link.href;
    a.textContent = link.priceEur ? `${link.label} · ${fromLabel} ${format(link.priceEur)}` : link.label;
    a.style.cssText = "display:block;margin-top:6px;font-weight:600;color:#1f2f8f;text-decoration:underline";
    if (/^https?:\/\//.test(link.href)) {
      a.target = "_blank";
      a.rel = "noopener noreferrer";
    } else {
      a.addEventListener("click", (e) => {
        e.preventDefault();
        go(link.href);
      });
    }
  }
  return root;
}

/**
 * Free OpenStreetMap map (MapLibre + OpenFreeMap vector tiles, place names in English): pins, price tags or numbered
 * route stops joined by the road path, popups, fit to the places. MapLibre needs `window`, so it is imported in the effect.
 */
export function OsmMap({ places, center, zoom = 12, route = false, activeId, fromLabel = "" }: OsmMapProps) {
  const ref = useRef<HTMLDivElement>(null);
  const t = useTranslations("map");
  const [failed, setFailed] = useState(false);
  const [summary, setSummary] = useState<{ distance: string; duration: string } | null>(null);
  const locale = useLocale();
  const fmt = useFormatter();
  const fmtRef = useRef(fmt);
  const router = useRouter();
  const routerRef = useRef(router);
  const { format } = useCurrency();
  const formatRef = useRef(format);
  const markersRef = useRef<Map<string, { holder: HTMLElement; draw: (active: boolean) => HTMLElement; marker: MapLibre.Marker }>>(new Map());
  const activeIdRef = useRef(activeId);
  const tRef = useRef(t);

  useEffect(() => {
    routerRef.current = router;
    formatRef.current = format;
    fmtRef.current = fmt;
    activeIdRef.current = activeId;
    tRef.current = t;
  }, [router, format, fmt, activeId, t]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let cancelled = false;
    let map: MapLibre.Map | null = null;
    const aborter = new AbortController();
    const markers = markersRef.current;

    import("maplibre-gl")
      .then((mod) => {
        if (cancelled) return;
        const ml = (mod as unknown as { default?: typeof MapLibre }).default ?? mod;
        const lngLat = (p: { lat: number; lng: number }): [number, number] => [p.lng, p.lat];
        const fallback: [number, number] = center ? [center[1], center[0]] : [30.8025, 26.8206];
        const m = new ml.Map({
          container: el,
          style: STYLE_URL,
          center: places[0] ? lngLat(places[0]) : fallback,
          zoom: places.length ? zoom : center ? zoom : 5,
          cooperativeGestures: true,
          attributionControl: { compact: true },
          locale: {
            "CooperativeGesturesHandler.WindowsHelpText": tRef.current("gestureWindows"),
            "CooperativeGesturesHandler.MacHelpText": tRef.current("gestureMac"),
            "CooperativeGesturesHandler.MobileHelpText": tRef.current("gestureMobile"),
          },
        });
        map = m;
        m.addControl(new ml.NavigationControl({ showCompass: false }), "top-left");

        // English labels: every symbol layer that shows a place name (road shields show refs and are left alone).
        m.on("style.load", () => {
          for (const layer of m.getStyle().layers ?? []) {
            if (layer.type !== "symbol") continue;
            const field = m.getLayoutProperty(layer.id, "text-field");
            if (field && JSON.stringify(field).includes("name")) m.setLayoutProperty(layer.id, "text-field", ENGLISH_NAME);
          }
        });

        places.forEach((place, i) => {
          const priced = !route && place.priceEur != null && place.priceEur > 0;
          const draw = (active: boolean) =>
            route
              ? numberElement(i + 1, i === 0 || i === places.length - 1, active)
              : priced
                ? priceElement(formatRef.current(place.priceEur!), active)
                : pinElement(KIND_COLOURS[place.kind], active);
          const holder = document.createElement("button");
          holder.type = "button";
          holder.setAttribute("aria-label", place.title);
          holder.style.cssText = "background:none;border:0;padding:0;cursor:pointer;line-height:0";
          holder.appendChild(draw(place.id === activeIdRef.current));
          const marker = new ml.Marker({ element: holder, anchor: route || priced ? "center" : "bottom" })
            .setLngLat(lngLat(place))
            .setPopup(new ml.Popup({ offset: route || priced ? 20 : 36, maxWidth: "280px" }).setDOMContent(popup(place, fromLabel, formatRef.current, (href) => routerRef.current.push(href))))
            .addTo(m);
          markers.set(place.id, { holder, draw, marker });
        });

        const fit = (coords: [number, number][]) => {
          if (coords.length < 2) return;
          const bounds = coords.reduce((b, c) => b.extend(c), new ml.LngLatBounds(coords[0], coords[0]));
          m.fitBounds(bounds, { padding: 56, maxZoom: 15, duration: 0 });
        };
        fit(places.map(lngLat));

        if (route && places.length > 1) {
          const styleReady = new Promise<void>((resolve) => (m.isStyleLoaded() ? resolve() : m.once("load", () => resolve())));
          // Road path from GET /route; straight dashed lines between the stops when routing is unavailable.
          Promise.all([api.routePath(places, { locale: locale as Locale, signal: aborter.signal }), styleReady]).then(
            ([found]) => {
              if (cancelled) return;
              const line: [number, number][] = found ? found.path.map(([lat, lng]) => [lng, lat]) : places.map(lngLat);
              m.addSource("route", { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: line } } });
              m.addLayer({ id: "route-casing", type: "line", source: "route", layout: { "line-join": "round", "line-cap": "round" }, paint: { "line-color": "#ffffff", "line-width": 9 } });
              m.addLayer({
                id: "route-line",
                type: "line",
                source: "route",
                layout: { "line-join": "round", "line-cap": "round" },
                paint: { "line-color": ROUTE_LINE, "line-width": 5, ...(found ? {} : { "line-dasharray": [2, 1.6] }) },
              });
              if (found) {
                fit(line);
                const minutes = Math.max(1, Math.round(found.duration_s / 60));
                setSummary({
                  distance: fmtRef.current.number(found.distance_m / 1000, { style: "unit", unit: "kilometer", maximumFractionDigits: found.distance_m < 10000 ? 1 : 0 }),
                  duration: minutes < 60 ? fmtRef.current.number(minutes, { style: "unit", unit: "minute", unitDisplay: "short" }) : `${Math.floor(minutes / 60)} h ${minutes % 60} min`,
                });
              }
            },
            () => undefined,
          );
        }
      })
      .catch((error: unknown) => {
        console.error("[OsmMap]", error);
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
      aborter.abort();
      setSummary(null);
      markers.clear();
      map?.remove();
    };
  }, [places, center, zoom, route, fromLabel, locale]);

  useEffect(() => {
    markersRef.current.forEach(({ holder, draw, marker }, id) => {
      holder.replaceChildren(draw(id === activeId));
      marker.getElement().style.zIndex = id === activeId ? "10" : "";
    });
  }, [activeId]);

  if (failed) return <p className="grid size-full place-items-center p-4 text-center text-sm text-ink-500">{t("loadError")}</p>;
  // Own stacking context so the map stays under the sticky header and dialogs.
  return (
    <div className="relative isolate z-0 size-full">
      <div ref={ref} className="size-full" />
      {summary && (
        <p className="absolute bottom-3 left-3 z-10 rounded-control bg-white/95 px-3 py-2 text-sm font-medium text-ink-900 shadow-card" aria-live="polite">
          {t("routeSummaryFree", summary)}
        </p>
      )}
    </div>
  );
}
