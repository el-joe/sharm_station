import { AccommodationSearch } from "@/components/accommodation/AccommodationSearch";
import { PROPERTY_SORTS, toAccommodationQuery, type AccommodationQuery } from "@/components/accommodation/property";
import { getNationality } from "@/lib/api/nationality-server";
import { AccommodationResults } from "@/components/accommodation/AccommodationResults";
import { Pagination } from "@/components/trips/Pagination";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { ApiError } from "@/lib/api/client";
import { mockApi } from "@/lib/api/mock-api";
import { getMeta, getProperties } from "@/lib/api/server";
import { PROPERTY_TYPES, type Locale, type PropertyFilters, type PropertySort, type PropertyType } from "@/lib/api/types";
import { pageMetadata } from "@/lib/seo";
import { nightsBetween } from "@/lib/utils";
import { Building2 } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { locale as rootLocale } from "next/root-params";
import { Suspense } from "react";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await rootLocale();
  const t = await getTranslations("accommodation");
  return pageMetadata({ locale, path: "/accommodation", title: t("metaTitle"), description: t("subtitle") });
}

type Search = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const iso = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);
const PER_PAGE = 8;

export default async function AccommodationPage({ searchParams }: PageProps<"/[locale]/accommodation">) {
  const locale = (await rootLocale()) as Locale;
  const [t, tc] = await Promise.all([getTranslations("accommodation"), getTranslations("common")]);
  return (
    <>
      <section className="bg-sand-50">
        <div className="container-page py-8 lg:py-12">
          <Breadcrumbs className="text-ink-700" label={tc("breadcrumbs")} items={[{ label: tc("home"), href: "/" }, { label: t("crumb") }]} />
          <h1 className="text-h1 mt-3 text-ink-900">{t("title")}</h1>
          <p className="mt-2 max-w-2xl text-ink-700 lg:text-lg">{t("subtitle")}</p>
        </div>
      </section>
      <div className="container-page py-8 lg:py-12">
        <Suspense fallback={<ResultsSkeleton />}>
          <Results locale={locale} searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}

/** Loading state: search bar, filters and three property cards. */
function ResultsSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-hidden>
      <div className="h-[104px] animate-pulse rounded-card bg-ink-100" />
      <div className="h-6 w-64 animate-pulse rounded bg-ink-100" />
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="grid gap-5 rounded-card border border-ink-100 bg-white p-5 shadow-card lg:grid-cols-[240px_minmax(0,1fr)_220px]">
          <div className="aspect-[16/10] animate-pulse rounded-image bg-ink-100 lg:aspect-square" />
          <div className="flex flex-col gap-3">
            <div className="h-7 w-2/3 animate-pulse rounded bg-ink-100" />
            <div className="h-4 w-1/2 animate-pulse rounded bg-ink-100" />
            <div className="h-24 animate-pulse rounded bg-ink-100" />
          </div>
          <div className="flex flex-col items-end gap-3">
            <div className="h-10 w-32 animate-pulse rounded bg-ink-100" />
            <div className="mt-auto h-12 w-44 animate-pulse rounded-control bg-ink-100" />
          </div>
          <div className="h-40 animate-pulse rounded-image bg-ink-100 lg:col-span-3" />
        </div>
      ))}
    </div>
  );
}

async function Results({ locale, searchParams }: { locale: Locale; searchParams: Search }) {
  const raw = await searchParams;
  const sort = one(raw.sort);
  const type = one(raw.type);
  const stars = Number(one(raw.stars));
  const query: AccommodationQuery = {
    destination: one(raw.destination) || undefined,
    type: (PROPERTY_TYPES as string[]).includes(type ?? "") ? (type as PropertyType) : undefined,
    stars: stars >= 1 && stars <= 5 ? stars : undefined,
    check_in: iso(one(raw.check_in)),
    check_out: iso(one(raw.check_out)),
    adults: Math.min(20, Math.max(1, Number(one(raw.adults)) || 2)),
    children: Math.min(10, Math.max(0, Number(one(raw.children)) || 0)),
    free_cancellation: one(raw.free_cancellation) === "1",
    // Old links: ?sort=rating (rooms listing) is the star rating now.
    sort: sort === "rating" ? "stars" : PROPERTY_SORTS.includes(sort as PropertySort) ? (sort as PropertySort) : "recommended",
  };
  if (!(query.check_in && query.check_out && query.check_out > query.check_in)) {
    query.check_in = undefined;
    query.check_out = undefined;
  }
  const page = Math.max(1, Number(one(raw.page)) || 1);
  const filters: PropertyFilters = { ...query, page, per_page: PER_PAGE };
  const nationality = await getNationality();
  const [result, meta, t] = await Promise.all([
    getProperties(filters, locale, nationality).catch((error: unknown) => {
      // Dates the API refuses (e.g. in the past): list the properties without them.
      if (error instanceof ApiError && error.isValidation && query.check_in) {
        query.check_in = undefined;
        query.check_out = undefined;
        return getProperties({ ...filters, check_in: undefined, check_out: undefined }, locale, nationality);
      }
      throw error;
    }),
    getMeta(locale),
    getTranslations("accommodation"),
  ]);
  const nights = query.check_in && query.check_out ? nightsBetween(query.check_in, query.check_out) : undefined;
  const buildings = result.data.map((p) => ({ slug: p.slug, name: p.name }));
  if (!buildings.length) buildings.push(...mockApi.properties({}, locale).data.map((p) => ({ slug: p.slug, name: p.name })));
  // Stay kept on every property / room link.
  const linkQuery: Record<string, string> = {};
  if (query.check_in) linkQuery.check_in = query.check_in;
  if (query.check_out) linkQuery.check_out = query.check_out;
  linkQuery.adults = String(query.adults);
  if (query.children) linkQuery.children = String(query.children);
  const view = one(raw.view) === "map" ? "map" : "list";

  return (
    <div className="flex flex-col gap-8">
      <AccommodationSearch key={JSON.stringify(query)} query={query} destinations={meta.destinations} buildings={buildings} total={result.meta.total} />
      {result.data.length === 0 ? (
        <div className="flex flex-col items-center rounded-card border border-dashed border-ink-300 px-6 py-16 text-center" data-testid="properties-empty">
          <Building2 className="size-10 text-ink-500" aria-hidden />
          <h2 className="mt-4 text-xl font-semibold">{t("emptyTitle")}</h2>
          <p className="mt-1 text-ink-700">{t("emptyText")}</p>
        </div>
      ) : (
        <div>
          <AccommodationResults properties={result.data} nights={nights} party={{ adults: query.adults, children: query.children }} query={linkQuery} initialView={view} />
          <p className="mt-6 text-sm text-ink-700">{t("priceNote")}</p>
          <Pagination page={result.meta.current_page} lastPage={result.meta.last_page} pathname="/accommodation" query={{ ...toAccommodationQuery(query), ...(view === "map" ? { view } : {}) }} />
        </div>
      )}
    </div>
  );
}
