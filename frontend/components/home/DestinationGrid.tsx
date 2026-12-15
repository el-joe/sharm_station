"use client";

import { AppImage } from "@/components/ui/AppImage";
import { Link } from "@/i18n/navigation";
import type { DestinationSummary } from "@/lib/api/types";
import AutoScroll from "embla-carousel-auto-scroll";
import useEmblaCarousel from "embla-carousel-react";
import { WheelGesturesPlugin } from "embla-carousel-wheel-gestures";
import { cn } from "@/lib/utils";
import { ArrowRight, BookOpen, Compass, MapPin, Palmtree, Plane, Sailboat, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

const fade = "linear-gradient(to right, transparent 0, black 7%, black 93%, transparent 100%)";
const CARD =
  "group relative flex h-[210px] w-40 select-none flex-col justify-end overflow-hidden rounded-card p-3.5 text-white shadow-[0_10px_30px_-15px_rgb(7_10_57/0.35)] ring-1 ring-transparent transition-all duration-500 ease-out hover:-translate-y-1.5 hover:shadow-[0_22px_45px_-15px_rgb(238_132_49/0.45)] hover:ring-brand-500/70 focus-visible:-translate-y-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 motion-reduce:hover:translate-y-0 md:h-[262px] md:w-[200px] md:p-4 lg:h-[315px] lg:w-60";

/**
 * "Trending now" rail from the Penpot page "Top destinations — Trending row v1": loops on its own,
 * stops while hovered/focused, and can be dragged, swiped or trackpad-scrolled either way.
 */
export function DestinationGrid({ destinations }: { destinations: DestinationSummary[] }) {
  const t = useTranslations("home.destinations");
  const [plugins] = useState(() => {
    const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const wheel = WheelGesturesPlugin();
    return reduced ? [wheel] : [wheel, AutoScroll({ speed: 0.8, startDelay: 600, stopOnInteraction: false, stopOnMouseEnter: true, stopOnFocusIn: true })];
  });
  const [viewportRef] = useEmblaCarousel({ loop: true, dragFree: true, align: "start" }, plugins);
  const [open, setOpen] = useState<string | null>(null);
  const items = destinations.slice(0, 6);
  // The loop needs more track than the widest screen, so the set is repeated; the copy is hidden from AT and Tab.
  const slides = [...items, ...items];

  return (
    <section className="section-y relative overflow-hidden bg-sand-50" aria-labelledby="dest-title">
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="absolute -start-40 -top-44 size-[30rem] rounded-full bg-[radial-gradient(closest-side,rgb(238_132_49/0.16),transparent)]" />
        <svg className="absolute start-[12%] top-[26%] hidden h-28 w-[78%] text-brand-500/45 md:block" viewBox="0 0 1000 110" preserveAspectRatio="none" fill="none">
          <path d="M0 105 Q 450 -40 1000 85" stroke="currentColor" strokeWidth="1.5" strokeDasharray="6 9" vectorEffect="non-scaling-stroke" />
        </svg>
        <Plane className="absolute end-[10%] top-[34%] size-7 rotate-[20deg] text-brand-500/55 md:size-9" strokeWidth={1.25} />
        <Palmtree className="absolute end-6 top-6 size-10 rotate-[10deg] text-brand-500/20 md:end-[7%] md:top-[9%] md:size-16" strokeWidth={1.25} />
        <Compass className="absolute start-[62%] top-[13%] hidden size-12 rotate-[15deg] text-primary-500/15 lg:block" strokeWidth={1.25} />
        <Sailboat className="absolute bottom-3 end-[20%] size-10 -rotate-[8deg] text-primary-500/15 md:size-14" strokeWidth={1.25} />
        <MapPin className="absolute bottom-6 start-[3%] size-7 text-brand-500/25" strokeWidth={1.25} />
      </div>

      <div className="container-page relative mb-8 flex flex-col gap-4 md:mb-12 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-xl">
          <p className="mb-3.5 inline-flex items-center gap-1.5 rounded-pill bg-brand-100 px-3 py-1.5 ring-1 ring-brand-500/35 ring-inset">
            <Sparkles className="size-3.5 text-brand-500" aria-hidden />
            <span className="text-[11px] font-semibold uppercase leading-none tracking-[0.2em] text-brand-700">{t("eyebrow")}</span>
          </p>
          <h2 id="dest-title" className="text-h2 text-ink-900">
            {t("title")}
          </h2>
          <p className="mt-2 text-base text-ink-700 lg:text-lg">{t("subtitle")}</p>
        </div>
        <Link href="/destinations" className="group inline-flex shrink-0 items-center gap-1.5 self-start font-semibold text-primary-700 hover:underline lg:self-auto">
          {t("all")}
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" aria-hidden />
        </Link>
      </div>

      <div ref={viewportRef} className="relative cursor-grab overflow-hidden py-3 active:cursor-grabbing" style={{ maskImage: fade, WebkitMaskImage: fade }}>
        <ul className="flex touch-pan-y">
          {slides.map((d, i) => {
            const copy = i >= items.length;
            return (
              <li key={`${d.slug}-${i}`} className="shrink-0 ps-3 md:ps-4 lg:ps-5" aria-hidden={copy || undefined}>
                {d.catalog_url ? (
                  <div
                    className={cn(CARD, "cursor-pointer")}
                    data-open={open === d.slug || undefined}
                    onClick={(e) => {
                      // Touch: the first tap shows "View" and "Catalogue" instead of opening the destination.
                      if (!(e.target as HTMLElement).closest("a")) setOpen((o) => (o === d.slug ? null : d.slug));
                    }}
                  >
                  <AppImage src={d.image} alt="" fill draggable={false} sizes="(min-width: 1024px) 240px, (min-width: 768px) 200px, 160px" className="object-cover transition-transform duration-700 ease-out group-hover:scale-110 motion-reduce:group-hover:scale-100" />
                  <span className="absolute inset-0 bg-[linear-gradient(to_bottom,transparent_35%,rgb(7_10_57/0.3)_60%,rgb(7_10_57/0.85))] transition-opacity group-hover:bg-[linear-gradient(to_bottom,transparent_35%,rgb(7_10_57/0.35)_60%,rgb(7_10_57/0.92))]" aria-hidden />
                  <span className="absolute start-3.5 top-3.5 inline-flex translate-y-2 items-center gap-1 rounded-pill bg-brand-500 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100 group-data-[open]:hidden md:start-4 md:top-4" aria-hidden>
                    {t("explore")}
                    <ArrowRight className="size-3 rtl:rotate-180" strokeWidth={2.5} />
                  </span>
                  <span className="relative font-display text-lg font-semibold leading-tight md:text-xl lg:text-[22px]">{d.name}</span>
                  <span className="relative mt-2 block h-[3px] w-6 rounded-full bg-brand-500 transition-all duration-500 group-hover:w-12 group-focus-visible:w-12" aria-hidden />
                  <span className="relative mt-2 text-xs text-white/85 md:text-[13px]">{t("count", { count: d.trips_count })}</span>
                    <span className="relative mt-3 flex translate-y-2 gap-2 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:opacity-100 group-data-[open]:translate-y-0 group-data-[open]:opacity-100">
                      <Link href={`/destinations/${d.slug}`} tabIndex={copy ? -1 : undefined} draggable={false} className="inline-flex h-9 flex-1 items-center justify-center gap-1 rounded-pill bg-white px-3 text-xs font-semibold text-ink-900 hover:bg-sand-50">
                        {t("view")}
                      </Link>
                      <Link href={`/destinations/${d.slug}/catalog`} tabIndex={copy ? -1 : undefined} draggable={false} aria-label={t("catalogFor", { name: d.name })} className="inline-flex h-9 flex-1 items-center justify-center gap-1 rounded-pill bg-brand-500 px-3 text-xs font-semibold text-white hover:bg-brand-700">
                        <BookOpen className="size-3.5" aria-hidden /> {t("catalog")}
                      </Link>
                    </span>
                  </div>
                ) : (
                  <Link href={`/destinations/${d.slug}`} tabIndex={copy ? -1 : undefined} draggable={false} className={CARD}>
                  <AppImage src={d.image} alt="" fill draggable={false} sizes="(min-width: 1024px) 240px, (min-width: 768px) 200px, 160px" className="object-cover transition-transform duration-700 ease-out group-hover:scale-110 motion-reduce:group-hover:scale-100" />
                  <span className="absolute inset-0 bg-[linear-gradient(to_bottom,transparent_35%,rgb(7_10_57/0.3)_60%,rgb(7_10_57/0.85))] transition-opacity group-hover:bg-[linear-gradient(to_bottom,transparent_35%,rgb(7_10_57/0.35)_60%,rgb(7_10_57/0.92))]" aria-hidden />
                  <span className="absolute start-3.5 top-3.5 inline-flex translate-y-2 items-center gap-1 rounded-pill bg-brand-500 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100 md:start-4 md:top-4" aria-hidden>
                    {t("explore")}
                    <ArrowRight className="size-3 rtl:rotate-180" strokeWidth={2.5} />
                  </span>
                  <span className="relative font-display text-lg font-semibold leading-tight md:text-xl lg:text-[22px]">{d.name}</span>
                  <span className="relative mt-2 block h-[3px] w-6 rounded-full bg-brand-500 transition-all duration-500 group-hover:w-12 group-focus-visible:w-12" aria-hidden />
                  <span className="relative mt-2 text-xs text-white/85 md:text-[13px]">{t("count", { count: d.trips_count })}</span>
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
