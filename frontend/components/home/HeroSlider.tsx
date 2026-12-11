"use client";

import { AppImage } from "@/components/ui/AppImage";
import type { HeroSlide } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useRef, useState } from "react";

const INTERVAL = 5000;
const FALLBACK: HeroSlide[] = [{ id: 0, image: "/images/cairo.webp", alt: "" }];

/**
 * Hero background from the Penpot page "Hero slider + Offers — v1": admin photos crossfade every 5 s with a slow zoom.
 * It holds still while the pointer or focus is inside the hero (someone is searching), while the tab is hidden,
 * and entirely under prefers-reduced-motion. The content (glass panel, search) is passed through unchanged.
 */
export function HeroSlider({ slides, labelledBy, children }: { slides: HeroSlide[]; labelledBy: string; children: ReactNode }) {
  const t = useTranslations("hero");
  const list = slides.length ? slides : FALLBACK;
  const [active, setActive] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [reduced, setReduced] = useState(false);
  // Bumped by a dot click so the 5 s timer restarts from the jump.
  const [cycle, setCycle] = useState(0);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onMotion = () => setReduced(media.matches);
    const onVisibility = () => setHidden(document.hidden);
    onMotion();
    // A pointer already resting on the hero before hydration never fires pointerenter.
    if (ref.current?.matches(":hover")) setHovered(true);
    media.addEventListener("change", onMotion);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      media.removeEventListener("change", onMotion);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const paused = hovered || focused || hidden || reduced || list.length < 2;
  useEffect(() => {
    if (paused) return;
    const timer = window.setTimeout(() => setActive((i) => (i + 1) % list.length), INTERVAL);
    return () => window.clearTimeout(timer);
  }, [paused, active, cycle, list.length]);

  return (
    <section
      ref={ref}
      className="relative isolate"
      aria-labelledby={labelledBy}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setFocused(false)}
    >
      <div className="absolute inset-0 -z-20 overflow-hidden bg-brand-navy-900">
        {list.map((slide, i) => (
          <div key={slide.id} aria-hidden={i !== active} className={cn("absolute inset-0 transition-opacity duration-1000 ease-in-out", i === active ? "z-[1] opacity-100" : "opacity-0")}>
            <AppImage
              src={slide.image}
              alt={slide.alt}
              fill
              preload={i === 0}
              loading={i === 0 ? undefined : "eager"}
              sizes="100vw"
              className={cn("object-cover", i === active && !reduced ? "scale-[1.08] transition-transform duration-[6000ms] ease-out" : "scale-100")}
            />
          </div>
        ))}
      </div>
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-brand-navy-900/10 to-brand-navy-900/65" aria-hidden />
      {children}
      {list.length > 1 && (
        <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1 lg:bottom-8">
          {list.map((slide, i) => (
            <button
              key={slide.id}
              type="button"
              aria-label={t("goToSlide", { n: i + 1 })}
              aria-current={i === active || undefined}
              onClick={() => {
                setActive(i);
                setCycle((c) => c + 1);
              }}
              className="grid h-6 min-w-6 place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <span className={cn("block h-2 rounded-full transition-all duration-300", i === active ? "w-7 bg-[#f2b33d]" : "w-2 bg-white/55 hover:bg-white/80")} />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
