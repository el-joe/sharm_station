/**
 * Cached server-side data access (Cache Components). Every function takes the
 * locale explicitly so it becomes part of the cache key. Prices are fetched in
 * EUR and converted in the browser (currency is a per-visitor cookie).
 *
 * Priced getters also take the visitor's nationality (CR-10): it is read from the
 * `ssv_nationality` cookie inside a <Suspense> boundary (see ./nationality-server.ts)
 * and passed in as an argument, so it is part of the cache key and prices are never
 * shared between nationalities. Calls without it (metadata, static params) get the
 * default-group prices and must not render prices.
 */
import { cacheLife, cacheTag } from "next/cache";
import { notFound, permanentRedirect } from "next/navigation";
import { fetchMovedPath, type RedirectSegment } from "../redirects";
import { api } from "./client";
import { mockApi } from "./mock-api";
import type { Locale, PropertyFilters, RoomFilters, TripFilters } from "./types";

export async function getMeta(locale: Locale) {
  "use cache";
  cacheLife("hours");
  cacheTag("meta");
  return api.meta({ locale });
}

export async function getHome(locale: Locale, nationality?: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag("home");
  return api.home({ locale, nationality });
}

export async function getTrips(filters: TripFilters, locale: Locale, nationality?: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag("trips");
  return api.trips(filters, { locale, nationality });
}

export async function getPackages(filters: TripFilters, locale: Locale, nationality?: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag("packages");
  return api.packages(filters, { locale, nationality });
}

export async function getTrip(slug: string, locale: Locale, nationality?: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag("trips", `trip:${slug}`);
  return api.trip(slug, { locale, nationality });
}

export async function getPackage(slug: string, locale: Locale, nationality?: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag("packages", `package:${slug}`);
  return api.packageDetail(slug, { locale, nationality });
}

export async function getRooms(filters: RoomFilters, locale: Locale, nationality?: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag("rooms");
  return api.rooms(filters, { locale, nationality });
}

/** GET /buildings: the property listing of the Accommodation page. */
export async function getProperties(filters: PropertyFilters, locale: Locale, nationality?: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag("rooms");
  return api.properties(filters, { locale, nationality });
}

export async function getRoom(id: number, locale: Locale, nationality?: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag("rooms", `room:${id}`);
  return api.room(id, { locale, nationality });
}

export async function getGoogleReviews(locale: Locale) {
  "use cache";
  cacheLife("hours");
  cacheTag("google-reviews");
  return api.googleReviews({ locale });
}

/** Slugs/ids to prerender at build time (generateStaticParams, sitemap). */
export async function getCatalogueKeys() {
  "use cache";
  cacheLife("hours");
  const [single, multi, nile, packages, rooms] = await Promise.all([
    api.trips({ type: "single_day", per_page: 48 }, { locale: "en" }),
    api.trips({ type: "multi_day", per_page: 48 }, { locale: "en" }),
    api.trips({ type: "nile", per_page: 48 }, { locale: "en" }),
    api.packages({ per_page: 48 }, { locale: "en" }),
    api.rooms({}, { locale: "en" }),
  ]);
  // Italian slugs by English slug, for the sitemap (most products share one slug).
  const italian = await Promise.all([
    api.trips({ type: "single_day", per_page: 48 }, { locale: "it" }),
    api.trips({ type: "multi_day", per_page: 48 }, { locale: "it" }),
    api.trips({ type: "nile", per_page: 48 }, { locale: "it" }),
    api.packages({ per_page: 48 }, { locale: "it" }),
  ]).catch(() => []);
  const english = [single, multi, nile, packages];
  const it: Record<string, string> = {};
  italian.forEach((list, i) => list.data.forEach((t) => {
    const en = english[i].data.find((e) => e.id === t.id);
    if (en && en.slug !== t.slug) it[en.slug] = t.slug;
  }));
  const keys = {
    it,
    trips: [...single.data, ...multi.data].map((t) => t.slug),
    nile: nile.data.map((t) => t.slug),
    packages: packages.data.map((t) => t.slug),
    rooms: rooms.data.map((r) => r.id),
    buildings: [...new Set(rooms.data.map((r) => r.building.slug))],
  };
  // Always have at least one param per route (required by Cache Components).
  if (!keys.trips.length) keys.trips = mockApi.allProductSlugs().filter((t) => t.type === "single_day" || t.type === "multi_day").map((t) => t.slug);
  if (!keys.nile.length) keys.nile = mockApi.allProductSlugs().filter((t) => t.type === "nile").map((t) => t.slug);
  if (!keys.packages.length) keys.packages = mockApi.allProductSlugs().filter((t) => t.type === "package").map((t) => t.slug);
  if (!keys.rooms.length) keys.rooms = mockApi.roomIds();
  if (!keys.buildings.length) keys.buildings = ["hotel-nile-view"];
  return keys;
}

export async function getDestinations(locale: Locale) {
  "use cache";
  cacheLife("hours");
  cacheTag("destinations");
  return api.destinations({ locale });
}

export async function getDestination(slug: string, locale: Locale, nationality?: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag("destinations", `destination:${slug}`);
  return api.destinationDetail(slug, { locale, nationality });
}

export async function getBuilding(slug: string, locale: Locale, nationality?: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag("rooms", `building:${slug}`);
  return api.building(slug, { locale, nationality });
}

export async function getTransferCatalog(locale: Locale) {
  "use cache";
  cacheLife("minutes");
  cacheTag("transfers");
  return api.transferCatalog({ locale });
}

/** Current path of a renamed trip / package / building / blog post (GET /redirects/resolve), or null. */
export async function getMovedPath(segment: RedirectSegment, slug: string, locale: Locale): Promise<string | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag("redirects", `redirect:${segment}:${slug}`);
  return (await fetchMovedPath(segment, slug, locale))?.path ?? null;
}

/**
 * Not-found path of the detail pages: a former slug answers a permanent redirect to the current URL
 * (SRS 15.3), anything else the localized 404.
 */
export async function notFoundOrMoved(segment: RedirectSegment, slug: string, locale: Locale): Promise<never> {
  const moved = await getMovedPath(segment, slug, locale);
  if (moved) permanentRedirect(moved);
  notFound();
}

/** Pathname per locale of a product page ("/trips/gita-in-barca" in Italian), for canonical and hreflang. */
export function localizedPaths(segment: RedirectSegment, slugs: Record<string, string> | null | undefined) {
  return slugs ? Object.fromEntries(Object.entries(slugs).map(([l, s]) => [l, `/${segment}/${s}`])) : null;
}

/** A product opened with the slug of another language moves to its own address (one URL per language). */
export function redirectToOwnSlug(segment: RedirectSegment, slug: string, own: string, locale: Locale) {
  if (own !== decodeURIComponent(slug)) permanentRedirect(`/${locale}/${segment}/${own}`);
}
