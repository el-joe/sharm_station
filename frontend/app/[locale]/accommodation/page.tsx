import { AccommodationFilterBar, AccommodationSearch, AccommodationSort } from "@/components/accommodation/AccommodationSearch";
import { StaysBanner } from "@/components/accommodation/StaysBanner";
import { PROPERTY_SORTS, RATING_OPTIONS, toAccommodationQuery, type AccommodationQuery } from "@/components/accommodation/property";
import { getNationality } from "@/lib/api/nationality-server";
import { AccommodationResults } from "@/components/accommodation/AccommodationResults";
import { Pagination } from "@/components/trips/Pagination";
import { ApiError } from "@/lib/api/client";
import { getMeta, getProperties } from "@/lib/api/server";
import { PROPERTY_TYPES, type Locale, type PropertyFilters, type PropertySort, type PropertyType } from "@/lib/api/types";
import { pageMetadata } from "@/lib/seo";
import { nightsBetween } from "@/lib/utils";
import { buttonClasses } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import { ArrowRight, Search as SearchIcon } from "lucide-react";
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
const money = (v?: string) => (v && /^\d{1,6}$/.test(v) ? Number(v) : undefined);

export default async function AccommodationPage({ searchParams }: PageProps<"/[locale]/accommodation">) {
  const locale = (await rootLocale()) as Locale;
  const t = await getTranslations("accommodation");
  return (
    <Suspense fallback={<ResultsSkeleton finding={t("finding")} />}>
      <Results locale={locale} searchParams={searchParams} />
    </Suspense>
  );
}

/** Loading state (Figma "Accommodation listing · Loading", 126:31777): search bar, filters and three card skeletons. */
function ResultsSkeleton({ finding }: { finding: string }) {
  return (
    <div className="pb-16">
      <div className="h-[220px] bg-primary-100 md:h-[260px] lg:h-[300px]" aria-hidden />
      <div className="container-page -mt-16 flex flex-col gap-6 md:-mt-[72px] lg:-mt-20">
      <div className="h-[80px] animate-pulse rounded-card bg-white shadow-raised" aria-hidden />
      <div className="h-9 w-2/3 animate-pulse rounded-pill bg-ink-100" aria-hidden />
      <div>
        <div className="flex flex-col gap-6">
          <p className="text-ink-700" role="status">{finding}</p>
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="grid gap-5 rounded-card border border-ink-100 bg-white p-3 lg:grid-cols-[240px_minmax(0,1fr)_180px]" aria-hidden>
              <div className="aspect-[16/10] animate-pulse rounded-image bg-ink-100 lg:aspect-auto lg:h-[240px]" />
              <div className="flex flex-col gap-3 py-2">
                <div className="h-7 w-2/3 animate-pulse rounded bg-ink-100" />
                <div className="h-4 w-1/2 animate-pulse rounded bg-ink-100" />
                <div className="h-6 w-1/3 animate-pulse rounded bg-ink-100" />
                <div className="h-4 w-5/6 animate-pulse rounded bg-ink-100" />
                <div className="h-4 w-2/3 animate-pulse rounded bg-ink-100" />
              </div>
              <div className="flex flex-col items-end gap-3 py-2">
                <div className="size-10 animate-pulse rounded bg-ink-100" />
                <div className="h-8 w-32 animate-pulse rounded bg-ink-100" />
                <div className="h-12 w-full animate-pulse rounded-control bg-ink-100" />
              </div>
            </div>
          ))}
        </div>
      </div>
      </div>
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
    amenities: (one(raw.amenities) ?? "").split(",").filter((c) => /^[a-z0-9_]{1,60}$/.test(c)).slice(0, 20),
    rating_min: (RATING_OPTIONS as readonly number[]).includes(Number(one(raw.rating_min))) ? Number(one(raw.rating_min)) : undefined,
    price_min: money(one(raw.price_min)),
    price_max: money(one(raw.price_max)),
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
  // Stay kept on every property / room link.
  const linkQuery: Record<string, string> = {};
  if (query.check_in) linkQuery.check_in = query.check_in;
  if (query.check_out) linkQuery.check_out = query.check_out;
  linkQuery.adults = String(query.adults);
  if (query.children) linkQuery.children = String(query.children);
  const view = one(raw.view) === "map" ? "map" : "list";

  const suggestions = [
    { label: t("suggest.nile"), href: "/nile" },
    { label: t("suggest.trips"), href: "/trips" },
    { label: t("suggest.transfers"), href: "/transfers" },
  ];

  const destination = meta.destinations.find((d) => d.slug === query.destination);

  return (
    <div className="pb-16 lg:pb-20">
      <StaysBanner destination={destination} />
      <div className="container-page relative z-10 -mt-16 flex flex-col gap-5 md:-mt-[72px] md:gap-6 lg:-mt-20">
      <AccommodationSearch key={JSON.stringify(query)} query={query} destinations={meta.destinations} buildings={buildings} />
      <AccommodationFilterBar key={`f${JSON.stringify(query)}`} query={query} destinations={meta.destinations} amenities={meta.amenities ?? []} total={result.meta.total} />
      <div>
        <div className="min-w-0">
          <AccommodationResults
            properties={result.data}
            nights={nights}
            party={{ adults: query.adults, children: query.children }}
            query={linkQuery}
            initialView={view}
            total={result.meta.total}
            stay={nights ? { check_in: query.check_in!, check_out: query.check_out!, nights } : undefined}
            toolbar={<AccommodationSort key="sort" query={query} />}
            empty={
              <div key="empty">
                <div className="flex flex-col items-center rounded-card border border-ink-100 bg-white px-6 py-10 text-center" data-testid="properties-empty">
                  <span className="grid size-[60px] place-items-center rounded-full bg-primary-100 text-primary-700"><SearchIcon className="size-6" aria-hidden /></span>
                  <h2 className="mt-4 text-xl font-semibold text-ink-900">{t("emptyTitle")}</h2>
                  <p className="mt-3 text-ink-700">{t("emptyText")}</p>
                  <ul className="mt-3 flex flex-wrap justify-center gap-2">
                    {suggestions.map((s) => (
                      <li key={s.href}>
                        <Link href={s.href} className="inline-flex h-8 items-center gap-1.5 rounded-pill border border-ink-300 px-3 text-sm font-medium text-ink-900 hover:border-primary-700">
                          {s.label}<ArrowRight className="size-3.5 rtl:rotate-180" aria-hidden />
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <Link href="/accommodation" className={buttonClasses("outline", "lg", "mt-4")}>{t("clearFilters")}</Link>
                </div>
                <p className="mt-6 text-sm text-ink-700">{t("emptyNote")}</p>
              </div>
            }
            footer={
              <div key="footer">
                <p className="text-sm text-ink-700">{t("priceNote")}</p>
                <Pagination page={result.meta.current_page} lastPage={result.meta.last_page} pathname="/accommodation" query={{ ...toAccommodationQuery(query), ...(view === "map" ? { view } : {}) }} />
              </div>
            }
          />
        </div>
      </div>
      </div>
    </div>
  );
}
