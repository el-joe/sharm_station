import { AppImage } from "@/components/ui/AppImage";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import type { MediaImage } from "@/lib/api/types";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

/**
 * Full-bleed hero of the property and room pages (Figma "Accommodation/Hero", 140:30639 / 140:30707): photo with a
 * dark overlay, breadcrumb + pill, the name and a meta row.
 */
export function DetailHero({ image, crumbs, pill, title, meta }: { image: MediaImage; crumbs: { label: string; href?: string }[]; pill?: string | null; title: string; meta: ReactNode[] }) {
  const tc = useTranslations("common");
  return (
    <section className="relative isolate flex min-h-[440px] items-end overflow-hidden text-white md:min-h-[520px]">
      <AppImage src={image.url} alt={image.alt} fill preload sizes="100vw" className="-z-20 object-cover" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-brand-navy-900/10 via-brand-navy-900/35 to-brand-navy-900/85" aria-hidden />
      <div className="container-page pb-8 pt-24 md:pb-12">
        <div className="flex flex-wrap items-center gap-3">
          <Breadcrumbs label={tc("breadcrumbs")} items={crumbs} />
          {pill && <span className="text-eyebrow rounded-pill bg-gold-500 px-2.5 py-1 text-brand-navy-900">{pill}</span>}
        </div>
        <h1 className="text-h1 mt-3 max-w-4xl lg:text-[56px] lg:leading-[64px]">{title}</h1>
        <ul className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm md:text-base">
          {meta.map((m, i) => (m ? <li key={i} className="inline-flex items-center gap-1.5">{m}</li> : null))}
        </ul>
      </div>
    </section>
  );
}
