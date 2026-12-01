import { DestinationCard } from "@/components/destinations/DestinationCard";
import { buttonClasses } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageIntro } from "@/components/ui/PageIntro";
import { Link } from "@/i18n/navigation";
import { getDestinations, getPackages } from "@/lib/api/server";
import { Price } from "@/lib/currency";
import { AppImage } from "@/components/ui/AppImage";
import type { Locale } from "@/lib/api/types";
import { pageMetadata } from "@/lib/seo";
import { MapPinned } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { locale as rootLocale } from "next/root-params";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await rootLocale();
  const t = await getTranslations("destinations");
  return pageMetadata({ locale, path: "/destinations", title: t("metaTitle"), description: t("subtitle"), image: "/images/luxor.webp" });
}

export default async function Page() {
  const locale = (await rootLocale()) as Locale;
  const [t, tc, destinations, featured] = await Promise.all([
    getTranslations("destinations"),
    getTranslations("card"),
    getDestinations(locale),
    // The route panel shows the first recommended package (real data); hidden when there is none.
    getPackages({ sort: "recommended", per_page: 1 }, locale).catch(() => null),
  ]);
  const pkg = featured?.data[0];
  return (
    <div className="container-page pb-16">
      <PageIntro crumbs={[{ label: t("crumb") }]} title={t("title")} subtitle={t("subtitle")} className="lg:[&_h1]:text-[56px] lg:[&_h1]:leading-[64px] [&_p]:max-w-none" />
      {/* Figma Destinations index (121:326150): editorial photograph under the introduction */}
      <div className="relative mb-8 h-[200px] overflow-hidden rounded-image md:h-[400px]">
        <AppImage src="/images/aswan.webp" alt={t("imageAlt")} fill preload loading="eager" sizes="(min-width: 1248px) 1200px, 100vw" className="object-cover" />
      </div>
      {destinations.length === 0 ? (
        <EmptyState icon={<MapPinned aria-hidden />} title={t("emptyTitle")} text={t("emptyText")} />
      ) : (
        <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {destinations.map((d, i) => (
            <li key={d.slug}>
              <DestinationCard destination={d} priority={i < 3} />
            </li>
          ))}
        </ul>
      )}
      <section className="mt-12 rounded-card border border-ink-300 bg-white p-6" aria-labelledby="route-title">
        <h2 id="route-title" className="font-display text-[28px] font-semibold leading-9 text-ink-900">{t("routeTitle")}</h2>
        <p className="mt-3 text-ink-700">{t("routeText")}</p>
        <div className="mt-4 grid items-center gap-6 md:grid-cols-2">
          {pkg && (
            <div className="relative h-[200px] overflow-hidden rounded-image bg-ink-100">
              <AppImage src={pkg.image.url} alt={pkg.image.alt} fill sizes="(min-width: 768px) 564px, 100vw" className="object-cover" />
            </div>
          )}
          <div className="flex flex-col items-start gap-4">
            {pkg && (
              <>
                <h3 className="font-display text-[28px] font-semibold leading-9 text-ink-900">{pkg.title}</h3>
                {pkg.route && pkg.route.length > 0 && (
                  <p className="text-ink-700">{pkg.route.map((r) => t("routeStage", { name: r.name, days: r.days })).join(" → ")}</p>
                )}
                <p className="text-ink-700">
                  {t("routeFrom")} <Price amount={pkg.price_from} /> {tc("perPerson")}
                  {pkg.badges.includes("transfers_included") && <> · {tc("transfersIncluded")}</>}
                </p>
              </>
            )}
            <Link href="/packages" className={buttonClasses("cta", "lg")}>{t("routeCta")}</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
