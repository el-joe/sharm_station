import { AppImage } from "@/components/ui/AppImage";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import type { Building } from "@/lib/api/types";
import { Star } from "lucide-react";
import { useTranslations } from "next-intl";

/**
 * Full-bleed hero of the property page (Figma "Building detail", 121:325717 / 121:325641): photo with a dark overlay,
 * breadcrumb + "4-star hotel" pill, the name and a meta row (stars · area · room types · top amenities).
 */
export function BuildingHero({ building: b, roomTypes, crumbs }: { building: Building; roomTypes: number; crumbs: { label: string; href?: string }[] }) {
  const t = useTranslations("buildingPage");
  const tc = useTranslations("common");
  const tr = useTranslations("room");
  return (
    <section className="relative isolate flex min-h-[440px] items-end overflow-hidden text-white md:min-h-[520px]">
      <AppImage src={b.image.url} alt={b.image.alt} fill preload sizes="100vw" className="-z-20 object-cover" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-brand-navy-900/10 via-brand-navy-900/35 to-brand-navy-900/85" aria-hidden />
      <div className="container-page pb-8 pt-24 md:pb-12">
        <div className="flex flex-wrap items-center gap-3">
          <Breadcrumbs label={tc("breadcrumbs")} items={crumbs} />
          <span className="text-eyebrow rounded-pill bg-gold-500 px-2.5 py-1 text-brand-navy-900">
            {b.stars > 0 ? t("starType", { count: b.stars, type: b.type }) : b.type}
          </span>
        </div>
        <h1 className="text-h1 mt-3 max-w-4xl lg:text-[56px] lg:leading-[64px]">{b.name}</h1>
        <ul className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm md:text-base">
          {b.stars > 0 && (
            <li className="inline-flex" role="img" aria-label={tr("stars", { count: b.stars })}>
              {Array.from({ length: b.stars }, (_, i) => <Star key={i} className="size-4 fill-white text-white" aria-hidden />)}
            </li>
          )}
          {b.location && <li>{b.location}</li>}
          {roomTypes > 0 && <li>{t("roomTypes", { count: roomTypes })}</li>}
          {b.amenities.length > 0 && <li>{b.amenities.slice(0, 3).join(" · ")}</li>}
        </ul>
      </div>
    </section>
  );
}
