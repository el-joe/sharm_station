import { routing } from "@/i18n/routing";
import { getBlogPosts } from "@/lib/api/content";
import { getCatalogueKeys, getDestinations } from "@/lib/api/server";
import { SITE_URL } from "@/lib/site";
import type { MetadataRoute } from "next";

const STATIC_PATHS = [
  "",
  "/trips",
  "/nile",
  "/packages",
  "/accommodation",
  "/transfers",
  "/destinations",
  "/become-a-partner",
  "/about",
  "/contact",
  "/faq",
  "/blog",
  "/booking-terms",
  "/cancellation-policy",
  "/privacy",
  "/cookie-policy",
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [keys, destinations, posts] = await Promise.all([getCatalogueKeys(), getDestinations("en"), getBlogPosts("en")]);
  const paths = [
    ...STATIC_PATHS,
    ...keys.trips.map((s) => `/trips/${s}`),
    ...keys.nile.map((s) => `/nile/${s}`),
    ...keys.packages.map((s) => `/packages/${s}`),
    ...keys.rooms.map((id) => `/rooms/${id}`),
    ...destinations.map((d) => `/destinations/${d.slug}`),
    ...posts.map((p) => `/blog/${p.slug}`),
  ];
  // One entry per locale, each listing every language version (hreflang).
  // Trips and packages can have an Italian slug: "/trips/boat-trip" is "/trips/gita-in-barca" in Italian.
  const own = (locale: string, path: string) => {
    const [, segment, slug] = path.split("/");
    return locale === "it" && slug && keys.it[slug] && ["trips", "nile", "packages"].includes(segment) ? `/${segment}/${keys.it[slug]}` : path;
  };
  return paths.flatMap((path) =>
    routing.locales.map((locale) => ({
      url: `${SITE_URL}/${locale}${own(locale, path)}`,
      changeFrequency: path === "" ? ("daily" as const) : ("weekly" as const),
      priority: path === "" ? 1 : path.split("/").length > 2 ? 0.7 : 0.8,
      alternates: { languages: Object.fromEntries(routing.locales.map((l) => [l, `${SITE_URL}/${l}${own(l, path)}`])) },
    })),
  );
}
