import { TransferBooking } from "@/components/transfers/TransferBooking";
import { AppImage } from "@/components/ui/AppImage";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { getTransferCatalog } from "@/lib/api/server";
import type { Locale } from "@/lib/api/types";
import { pageMetadata } from "@/lib/seo";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { locale as rootLocale } from "next/root-params";
import { Suspense } from "react";

/** Coordinates passed from the home search (?to_lat=&to_lng=) when a suggestion was picked. */
function toPoint(lat?: string, lng?: string) {
  const la = Number(lat);
  const ln = Number(lng);
  return lat && lng && Number.isFinite(la) && Number.isFinite(ln) ? { lat: la, lng: ln } : null;
}

export async function generateMetadata(): Promise<Metadata> {
  const locale = await rootLocale();
  const t = await getTranslations("transfers");
  return pageMetadata({ locale, path: "/transfers", title: t("metaTitle"), description: t("subtitle"), image: "/images/airport.webp" });
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
/** Party size passed from a booked stay (?passengers=), within the quote limits (1-60). */
const count = (v?: string) => (v && Number.isInteger(Number(v)) ? Math.min(60, Math.max(1, Number(v))) : undefined);

export default async function TransfersPage({ searchParams }: PageProps<"/[locale]/transfers">) {
  const [t, tc] = await Promise.all([getTranslations("transfers"), getTranslations("common")]);
  const catalog = await getTransferCatalog((await rootLocale()) as Locale);
  return (
    <div className="container-page flex flex-col gap-6 pb-28 pt-6 lg:gap-8 lg:pb-16 lg:pt-10">
      {/* Figma Transfer (105:32635): breadcrumb, title, image first (CR-3), then the booking steps + quote */}
      <div>
        <Breadcrumbs className="text-ink-700" label={tc("breadcrumbs")} items={[{ label: tc("home"), href: "/" }, { label: t("crumb") }]} />
        <h1 className="text-h1 mt-3 text-ink-900">{t("title")}</h1>
        <p className="mt-2 max-w-3xl text-ink-700 lg:text-lg">{t("subtitle")}</p>
      </div>
      <div className="relative h-[200px] overflow-hidden rounded-image md:h-[360px]">
        <AppImage src="/images/airport.webp" alt={t("imageAlt")} fill preload loading="eager" sizes="(min-width: 1248px) 1200px, 100vw" className="object-cover" />
      </div>
      <Suspense fallback={<TransferBooking catalog={catalog} />}>
        {searchParams.then((sp) => (
          <TransferBooking catalog={catalog} initial={{ hub: one(sp.hub), destination: one(sp.to), date: one(sp.date), returnDate: one(sp.return), passengers: count(one(sp.passengers)), point: toPoint(one(sp.to_lat), one(sp.to_lng)) }} />
        ))}
      </Suspense>
    </div>
  );
}
