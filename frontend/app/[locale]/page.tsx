import { CategoryTiles } from "@/components/home/CategoryTiles";
import { DestinationGrid } from "@/components/home/DestinationGrid";
import { FeaturedTrips } from "@/components/home/FeaturedTrips";
import { HomeHero } from "@/components/home/HomeHero";
import { OffersSection } from "@/components/home/OffersSection";
import { NileBanner } from "@/components/home/NileBanner";
import { PackageRouteBand } from "@/components/home/PackageRouteBand";
import { TransfersSection } from "@/components/home/TransfersSection";
import { WhyBookWithUs } from "@/components/home/WhyBookWithUs";
import { BlogTeaser } from "@/components/home/BlogTeaser";
import { getBlogPosts } from "@/lib/api/content";
import { PropertyTile } from "@/components/accommodation/PropertyTile";
import { GoogleReviewsSection } from "@/components/reviews/GoogleReviewsSection";
import { TripCard } from "@/components/trips/TripCard";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { getHome, getProperties, getTransferCatalog } from "@/lib/api/server";
import type { Locale } from "@/lib/api/types";
import { pageMetadata } from "@/lib/seo";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { locale as rootLocale } from "next/root-params";
import { getNationality } from "@/lib/api/nationality-server";
import { Suspense } from "react";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await rootLocale();
  const t = await getTranslations("meta");
  return pageMetadata({ locale, path: "/", title: t("homeTitle"), description: t("defaultDescription"), image: "/images/cairo.webp" });
}

export default async function HomePage() {
  const locale = (await rootLocale()) as Locale;
  // Non-price content (hero, destinations, reviews) is prerendered; the priced sections
  // depend on the visitor's nationality cookie and stream in behind <Suspense>.
  const [home, catalog, posts] = await Promise.all([getHome(locale), getTransferCatalog(locale), getBlogPosts(locale).catch(() => [])]);
  const hubs = catalog.hubs;
  const hotels = [...new Map(home.rooms.map((r) => [r.building.slug, { slug: r.building.slug, name: r.building.name, stars: r.building.stars, city: r.building.location }])).values()];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "TravelAgency",
    name: SITE_NAME,
    url: `${SITE_URL}/${locale}`,
    image: `${SITE_URL}/images/cairo.webp`,
    telephone: "+201234567890",
    address: { "@type": "PostalAddress", addressLocality: "Sharm El Sheikh", addressCountry: "EG" },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <HomeHero destinations={home.destinations} hubs={hubs} hotels={hotels} rating={home.hero_stats.rating} slides={home.hero_slides} />
      <CategoryTiles />
      <OffersSection offers={home.offers} />
      <DestinationGrid destinations={home.destinations} />
      <Suspense fallback={<PricedSkeleton />}>
        <PricedSections locale={locale} />
      </Suspense>
      <TransfersSection catalog={catalog} />
      <WhyBookWithUs />
      <GoogleReviewsSection data={home.google_reviews} />
      <BlogTeaser posts={posts} />
    </>
  );
}

/** The popular trips, packages and stays (right after destinations), then the Nile cruise; priced for the visitor's nationality. */
async function PricedSections({ locale }: { locale: Locale }) {
  const nationality = await getNationality();
  const [home, properties, t] = await Promise.all([getHome(locale, nationality), getProperties({ sort: "recommended", per_page: 4 }, locale, nationality), getTranslations("home")]);
  const classic = home.packages[0];
  const cruise = home.nile.find((n) => (n.days ?? 0) > 1) ?? home.nile[0];
  return (
    <>
      <section className="section-y" aria-labelledby="featured-title">
        <div className="container-page">
          <div id="featured-title">
            <SectionHeader title={t("featured.title")} subtitle={t("featured.subtitle")} link={{ href: "/trips", label: t("featured.all") }} />
          </div>
          <FeaturedTrips trips={home.featured_trips} />
        </div>
      </section>

      <section className="section-y bg-sand-50" aria-labelledby="packages-title">
        <div className="container-page">
          <div id="packages-title">
            <SectionHeader title={t("packages.title")} subtitle={t("packages.subtitle")} link={{ href: "/packages", label: t("packages.all") }} />
          </div>
          {classic?.route && (
            <PackageRouteBand
              stops={classic.route.map((r, i) => ({ name: r.name, text: t(`packages.stop${Math.min(i, 2)}` as "packages.stop0", { days: r.days }) }))}
            />
          )}
          <ul className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:grid-cols-2 md:gap-6 md:overflow-visible md:px-0 md:pb-0 lg:grid-cols-3">
            {home.packages.slice(0, 3).map((p) => (
              <li key={p.slug} className="w-[280px] shrink-0 snap-start md:w-auto">
                <TripCard trip={p} className="h-full" />
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="section-y" aria-labelledby="stay-title">
        <div className="container-page">
          <div id="stay-title">
            <SectionHeader title={t("stay.title")} subtitle={t("stay.subtitle")} link={{ href: "/accommodation", label: t("stay.all") }} />
          </div>
          <ul className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:grid-cols-2 md:gap-6 md:overflow-visible md:px-0 md:pb-0 lg:grid-cols-4">
            {properties.data.slice(0, 4).map((p) => (
              <li key={p.id} className="w-[280px] shrink-0 snap-start md:w-auto">
                <PropertyTile property={p} className="h-full" />
              </li>
            ))}
          </ul>
        </div>
      </section>

      <NileBanner cruise={cruise} />

    </>
  );
}

function PricedSkeleton() {
  return (
    <div className="section-y" aria-hidden>
      <div className="container-page grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-[420px] animate-pulse rounded-card bg-ink-100" />
        ))}
      </div>
    </div>
  );
}
