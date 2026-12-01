import { AppImage } from "@/components/ui/AppImage";
import { Badge, BadgeIcons } from "@/components/ui/Badge";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { buttonClasses } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import { getNationality } from "@/lib/api/nationality-server";
import { getMeta, getPackages, getTrips } from "@/lib/api/server";
import type { Locale } from "@/lib/api/types";
import { ArrowRight, Route, Sailboat, Search, UtensilsCrossed, Waves } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { ListingShell } from "./ListingShell";
import { Pagination } from "./Pagination";
import { TripCard } from "./TripCard";
import { parseListingState, toApiFilters, toQuery, type ListingKind } from "./filters";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const PATHS: Record<ListingKind, string> = { trips: "/trips", nile: "/nile", packages: "/packages" };

/** Trips / Nile / Packages listing (SRS 13.1, 13.2: no date filter). */
export async function ListingPage({ kind, locale, searchParams }: { kind: ListingKind; locale: Locale; searchParams: SearchParams }) {
  const t = await getTranslations(`listing.${kind}`);
  const tc = await getTranslations("common");
  const crumbs = [{ label: tc("home"), href: "/" }, { label: t("crumb") }];
  return (
    <>
      {kind === "nile" ? (
        <NileHero crumbs={crumbs} breadcrumbsLabel={tc("breadcrumbs")} />
      ) : kind === "packages" ? (
        // Figma "Packages listing / Desktop" (121:326278): white page introduction.
        <div className="container-page pt-6 lg:pt-12">
          <Breadcrumbs className="text-ink-700" label={tc("breadcrumbs")} items={crumbs} />
          <h1 className="text-h1 mt-3 text-ink-900 lg:mt-8 lg:text-[56px] lg:leading-[64px]">{t("title")}</h1>
          <p className="mt-3 text-ink-700 lg:text-lg">{t("subtitle")}</p>
        </div>
      ) : (
        <>
        {/* Figma Trips listing (77:5807): white intro, breadcrumbs, H1 with the result count beside it. */}
        <section>
          <div className="container-page pt-6 lg:pt-12">
            <Breadcrumbs className="text-ink-700" label={tc("breadcrumbs")} items={crumbs} />
            <div className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <h1 className="text-h1 text-ink-900">{t("title")}</h1>
              <Suspense fallback={null}>
                <ResultCount kind={kind} locale={locale} searchParams={searchParams} />
              </Suspense>
            </div>
          </div>
        </section>
        </>
      )}
      <div className={kind === "packages" ? "container-page py-8" : kind === "trips" ? "container-page pt-6 pb-8 lg:pt-8 lg:pb-12" : "container-page py-8 lg:py-12"}>
        <Suspense fallback={<ListingSkeleton />}>
          <ListingResults kind={kind} locale={locale} searchParams={searchParams} />
        </Suspense>
      </div>
      {kind === "packages" && <PackagesClosing />}
    </>
  );
}

/** Figma Nile listing (98:14208): full-bleed photo hero with the Nile tag, title, intro and highlights. */
async function NileHero({ crumbs, breadcrumbsLabel }: { crumbs: { label: string; href?: string }[]; breadcrumbsLabel: string }) {
  const t = await getTranslations("listing.nile");
  const chips = [
    { Icon: Route, label: t("chips.route") },
    { Icon: Sailboat, label: t("chips.felucca") },
    { Icon: UtensilsCrossed, label: t("chips.dinners") },
  ];
  return (
    <section className="relative isolate overflow-hidden bg-primary-700 text-white">
      <AppImage src="/images/nile-cruise.webp" alt="" fill preload loading="eager" sizes="100vw" className="-z-10 object-cover" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-brand-navy-900/65 via-brand-navy-900/25 to-transparent" />
      <div className="container-page flex min-h-[340px] flex-col justify-center py-10 lg:min-h-[438px] lg:py-14">
        <Breadcrumbs className="text-white/90 [&_a]:underline" label={breadcrumbsLabel} items={crumbs} />
        <Badge tone="navy" icon={<Waves aria-hidden />} className="mt-5 self-start">{t("tag")}</Badge>
        <h1 className="text-h1 mt-3 lg:text-[56px] lg:leading-[64px]">{t("title")}</h1>
        <p className="mt-3 max-w-[620px] text-white/90 lg:text-lg">{t("intro")}</p>
        <ul className="mt-5 flex flex-wrap gap-2">
          {chips.map(({ Icon, label }) => (
            <li key={label} className="inline-flex h-8 items-center gap-1.5 rounded-control bg-white/15 px-3 text-sm backdrop-blur-sm">
              <Icon className="size-4" aria-hidden /> {label}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Figma packages listing closing panel: "One journey. All the connections." */
async function PackagesClosing() {
  const t = await getTranslations("listing.packages");
  const tc = await getTranslations("card");
  return (
    <div className="container-page pb-12 lg:pb-16">
      <section className="flex flex-col items-start gap-4 rounded-card border border-ink-300 bg-white p-6" aria-labelledby="packages-closing-title">
        <h2 id="packages-closing-title" className="font-display text-[28px] font-semibold leading-9 text-ink-900">{t("closingTitle")}</h2>
        <Badge tone="info" icon={BadgeIcons.transfers}>{tc("transfersIncluded")}</Badge>
        <p className="text-ink-700">{t("closingText")}</p>
        <Link href="/contact" className={buttonClasses("outline", "lg")}>{t("closingCta")}</Link>
      </section>
    </div>
  );
}

/** "24 trips found" beside the H1 (same cached query as the results). */
async function ResultCount({ kind, locale, searchParams }: { kind: ListingKind; locale: Locale; searchParams: SearchParams }) {
  const state = parseListingState(await searchParams);
  const filters = toApiFilters(kind, state);
  const nationality = await getNationality();
  const [result, t] = await Promise.all([kind === "packages" ? getPackages(filters, locale, nationality) : getTrips(filters, locale, nationality), getTranslations("filters")]);
  return <p className="text-lg text-ink-700 lg:text-xl">{t("found", { count: result.meta.total })}</p>;
}

async function ListingResults({ kind, locale, searchParams }: { kind: ListingKind; locale: Locale; searchParams: SearchParams }) {
  const state = parseListingState(await searchParams);
  const filters = toApiFilters(kind, state);
  const nationality = await getNationality();
  const [result, meta, tl] = await Promise.all([
    kind === "packages" ? getPackages(filters, locale, nationality) : getTrips(filters, locale, nationality),
    getMeta(locale),
    getTranslations(`listing.${kind}`),
  ]);
  const { total, current_page, per_page } = result.meta;
  const first = total ? (current_page - 1) * per_page + 1 : 0;
  const resultsLabel =
    kind === "nile" ? tl("showing", { from: first, to: Math.min(total, first + result.data.length - 1), total }) : kind === "packages" ? tl("results", { count: total }) : undefined;
  return (
    <ListingShell kind={kind} state={state} meta={result.meta} shown={result.data.length} destinations={meta.destinations} resultsLabel={resultsLabel} filtersTitle={kind === "packages" ? tl("filtersTitle") : undefined}>
      {result.data.length === 0 ? (
        <EmptyResults kind={kind} locale={locale} nationality={nationality} />
      ) : (
        <ul className={kind === "packages" ? "grid gap-6 sm:grid-cols-2" : "grid gap-6 sm:grid-cols-2 xl:grid-cols-3"}>
          {result.data.map((trip, i) => (
            <li key={trip.slug}>
              <TripCard trip={trip} className="h-full" priority={i < 3} />
            </li>
          ))}
        </ul>
      )}
      <Pagination page={result.meta.current_page} lastPage={result.meta.last_page} pathname={PATHS[kind]} query={toQuery({ ...state, page: 1 })} />
    </ListingShell>
  );
}

function ListingSkeleton() {
  return (
    <div className="grid gap-8 lg:grid-cols-[280px_1fr]" aria-hidden>
      <div className="hidden h-[520px] animate-pulse rounded-card bg-ink-100 lg:block" />
      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-[440px] animate-pulse rounded-card bg-ink-100" />
        ))}
      </div>
    </div>
  );
}

/** Figma Trips listing / Empty (77:7228): message, suggestions, "Clear filters", then popular trips. */
async function EmptyResults({ kind, locale, nationality }: { kind: ListingKind; locale: Locale; nationality?: string }) {
  const t = await getTranslations("filters");
  const popular = await (kind === "packages" ? getPackages({ per_page: 3 }, locale, nationality) : getTrips(toApiFilters(kind, parseListingState({})), locale, nationality)).catch(() => null);
  const suggestions = [
    { href: "/nile", label: t("suggest.nile") },
    { href: "/packages", label: t("suggest.packages") },
    { href: "/transfers", label: t("suggest.transfers") },
  ];
  return (
    <>
      <div className="flex flex-col items-center rounded-card border border-ink-100 bg-white px-6 py-10 text-center shadow-card">
        <span className="grid size-14 place-items-center rounded-full bg-primary-100 text-primary-700">
          <Search className="size-6" aria-hidden />
        </span>
        <h2 className="mt-4 text-xl font-semibold text-ink-900">{t("emptyTitle")}</h2>
        <p className="mt-2 text-ink-700">{t("emptyText")}</p>
        <ul className="mt-4 flex flex-wrap justify-center gap-2">
          {suggestions.map((s) => (
            <li key={s.href}>
              <Link href={s.href} className="inline-flex h-8 items-center gap-1.5 rounded-pill border border-ink-300 px-3 text-sm text-ink-900 hover:border-primary-500">
                {s.label}
                <ArrowRight className="size-3.5 rtl:rotate-180" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
        <Link href={PATHS[kind]} className={buttonClasses("outline", "md", "mt-6")}>
          {t("clearFilters")}
        </Link>
      </div>
      {popular && popular.data.length > 0 && (
        <section className="mt-10" aria-labelledby="popular-title">
          <h2 id="popular-title" className="text-h3 font-display text-ink-900">
            {t("popular")}
          </h2>
          <ul className="mt-6 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {popular.data.slice(0, 3).map((trip) => (
              <li key={trip.slug}>
                <TripCard trip={trip} className="h-full" />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
