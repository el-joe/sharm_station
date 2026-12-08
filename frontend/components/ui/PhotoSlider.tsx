"use client";

import { AppImage } from "@/components/ui/AppImage";
import type { MediaImage } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { ChevronLeft, ChevronRight, Images } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState, type ReactNode } from "react";

/**
 * Photo slider of the Nile card and the detail summaries (Penpot "PhotoSlider"): arrows, swipe, up to five dots and
 * the "1/N" counter. `children` are the overlays (badges, favourite). Controlled when `index` is given.
 */
export function PhotoSlider({ photos, sizes, className, priority = false, index: controlled, onIndexChange, children }: {
  photos: MediaImage[];
  sizes: string;
  className?: string;
  priority?: boolean;
  index?: number;
  onIndexChange?: (index: number) => void;
  children?: ReactNode;
}) {
  const t = useTranslations("accommodation");
  const [own, setOwn] = useState(0);
  const index = controlled ?? own;
  const n = photos.length;
  const step = (d: number) => (onIndexChange ?? setOwn)((index + d + n) % n);
  const touchX = useRef<number | null>(null);
  // At most five dots: the active one stays in the middle while there are photos on both sides.
  const dots = Math.min(n, 5);
  const active = n <= 5 ? index : index < 2 ? index : index > n - 3 ? 5 - (n - index) : 2;
  const arrow = "absolute top-1/2 z-10 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink-900 shadow-card transition hover:bg-white md:size-10";
  const photo = photos[index] ?? photos[0];
  return (
    <div
      className={cn("relative overflow-hidden bg-ink-100", className)}
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current === null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        touchX.current = null;
        if (n > 1 && Math.abs(dx) > 40) step(dx < 0 === (document.dir !== "rtl") ? 1 : -1);
      }}
    >
      {photo && <AppImage src={photo.url} alt={photo.alt} fill sizes={sizes} preload={priority && index === 0} className="object-cover" />}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/45 to-transparent" />
      {children}
      {n > 1 && (
        <>
          <button type="button" className={cn(arrow, "start-3")} onClick={() => step(-1)} aria-label={t("prevPhoto")}><ChevronLeft className="size-[18px] rtl:rotate-180" aria-hidden /></button>
          <button type="button" className={cn(arrow, "end-3")} onClick={() => step(1)} aria-label={t("nextPhoto")}><ChevronRight className="size-[18px] rtl:rotate-180" aria-hidden /></button>
          <span aria-hidden className="absolute bottom-3.5 left-1/2 flex -translate-x-1/2 items-center gap-1.5">
            {Array.from({ length: dots }, (_, i) => <span key={i} className={cn("rounded-full bg-white", i === active ? "size-[7px]" : "size-1.5 opacity-60")} />)}
          </span>
        </>
      )}
      <span className="absolute bottom-3 end-3 inline-flex h-6 items-center gap-1 rounded-lg bg-ink-900/70 px-2 text-xs font-medium text-white" aria-live="polite">
        <Images className="size-3.5" aria-hidden />
        {t("photoCount", { index: index + 1, total: n })}
      </span>
    </div>
  );
}

/** Detail-page gallery (Penpot "… detail — top summary"): the slider over a row of five thumbnails from md up. */
export function SummaryGallery({ photos, children }: { photos: MediaImage[]; children?: ReactNode }) {
  const t = useTranslations("accommodation");
  const [index, setIndex] = useState(0);
  const thumbs = photos.slice(0, 5);
  const more = photos.length - thumbs.length;
  return (
    <div className="flex flex-col gap-2.5">
      <PhotoSlider photos={photos} index={index} onIndexChange={setIndex} priority sizes="(min-width: 1024px) 720px, 100vw" className="aspect-[3/2] md:rounded-card lg:aspect-[716/450]">
        {children}
      </PhotoSlider>
      {thumbs.length > 1 && (
        <ul className="hidden grid-cols-5 gap-2.5 md:grid">
          {thumbs.map((p, i) => (
            <li key={p.url}>
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-label={t("photoCount", { index: i + 1, total: photos.length })}
                aria-current={i === index}
                className={cn("relative block aspect-[8/5] w-full overflow-hidden rounded-image transition", i === index ? "outline-[3px] -outline-offset-[3px] outline-brand-500" : "hover:opacity-90")}
              >
                <AppImage src={p.url} alt="" fill sizes="144px" className="object-cover" />
                {i === thumbs.length - 1 && more > 0 && (
                  <span className="absolute inset-0 grid place-items-center bg-ink-900/60 text-sm font-bold text-white">
                    <span className="inline-flex items-center gap-1"><Images className="size-4" aria-hidden />+{more}</span>
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
