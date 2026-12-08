import { AppImage } from "@/components/ui/AppImage";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { destinationBanner } from "@/lib/api/images";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

/**
 * Banner of the Accommodation page (Penpot "DestinationBanner"): "Hotels in <destination>" over the destination's
 * banner photo, fading to white behind the text. Without a destination it reads "Hotels & stays in Egypt".
 */
export async function StaysBanner({ destination }: { destination?: { name: string; banner?: string } }) {
  const [t, tc] = await Promise.all([getTranslations("accommodation"), getTranslations("common")]);
  const place = (chunks: ReactNode) => <span className="text-brand-500 max-md:block">{chunks}</span>;
  return (
    <section className="relative isolate overflow-hidden bg-primary-100">
      <AppImage src={destination?.banner ?? destinationBanner(null)} alt="" fill priority sizes="100vw" className="-z-20 object-cover object-right" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-white/95 via-white/80 to-white/0 max-md:via-white/75 md:via-35% md:to-70%" aria-hidden />
      <div className="container-page pb-20 pt-6 md:pb-24 md:pt-10 lg:pb-28 lg:pt-11">
        <Breadcrumbs
          className="text-[13px] text-ink-700"
          label={tc("breadcrumbs")}
          items={[{ label: tc("home"), href: "/" }, ...(destination ? [{ label: t("crumb"), href: "/accommodation" }, { label: destination.name }] : [{ label: t("crumb") }])]}
        />
        <h1 className="mt-3 font-sans text-[28px] font-extrabold leading-[1.15] tracking-tight text-ink-900 md:max-w-none md:text-4xl lg:text-[46px]">
          {destination ? t.rich("bannerTitle", { place, name: destination.name }) : t.rich("bannerTitleAll", { place })}
        </h1>
        <p className="mt-2 text-[15px] text-ink-700 md:mt-3 md:text-lg">{t("bannerSubtitle")}</p>
      </div>
    </section>
  );
}
