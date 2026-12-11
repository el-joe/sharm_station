"use client";

import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * In-page anchor navigation (Overview, Gallery, …, Book). Labels come from `trip.nav.{key}` unless a section passes
 * its own `label`. `chips` (property page) shows pill chips below md instead of underlined tabs.
 *
 * `title` (+ optional `meta` line) is the product name (Penpot "Sticky title on detail pages — v1"): hidden while the
 * bar sits under the hero H1, shown once the bar sticks under the site header. One row from lg; below lg it is a row
 * above the tabs that grows with a matching negative margin, so the page below never jumps.
 */
export function SectionNav({ sections, variant = "tabs", title, meta }: { sections: { id: string; key?: string; label?: string }[]; variant?: "tabs" | "chips"; title?: string; meta?: ReactNode }) {
  const t = useTranslations("trip.nav");
  const chips = variant === "chips";
  const ref = useRef<HTMLElement>(null);
  // Scroll-spy: the section nearest the top of the viewport is marked current (Figma: orange underline).
  const [active, setActive] = useState(sections[0]?.id);
  const [stuck, setStuck] = useState(false);
  const ids = sections.map((s) => s.id).join(",");
  useEffect(() => {
    const els = ids.split(",").map((id) => document.getElementById(id)).filter((e): e is HTMLElement => !!e);
    const onScroll = () => {
      if (ref.current) {
        const header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--header-h")) || 0;
        setStuck(ref.current.getBoundingClientRect().top <= header + 1 && window.scrollY > 0);
      }
      if (!els.length) return;
      const line = 200;
      let current = els[0].id;
      for (const el of els) if (el.getBoundingClientRect().top <= line) current = el.id;
      setActive(current);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [ids]);

  const titleBlock = title && (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}
      title={title}
      tabIndex={stuck ? undefined : -1}
      className="block min-w-0 max-w-full text-start"
    >
      <span className="block truncate font-display text-[17px] font-semibold leading-tight text-ink-900 md:text-lg">{title}</span>
      {meta && <span className="mt-1 flex items-center gap-1.5 truncate text-xs text-ink-500 [&_svg]:size-3 [&_svg]:shrink-0">{meta}</span>}
    </button>
  );

  return (
    <nav
      ref={ref}
      aria-label={t("label")}
      data-stuck={stuck || undefined}
      className={cn(
        "group/nav sticky top-[var(--header-h,65px)] z-20 border-b border-ink-100 bg-white transition-[box-shadow,margin] duration-200 data-[stuck]:shadow-card motion-reduce:transition-none",
        title && "max-lg:data-[stuck]:-mb-[60px]",
      )}
    >
      <div className={cn("container-page", title && "lg:flex lg:items-center lg:gap-8")}>
        {title && (
          <div
            aria-hidden={!stuck}
            className="overflow-hidden transition-[height,opacity,translate] duration-200 max-lg:h-0 max-lg:group-data-[stuck]/nav:h-[60px] max-lg:group-data-[stuck]/nav:border-b max-lg:group-data-[stuck]/nav:border-ink-100 max-lg:flex max-lg:items-center opacity-0 group-data-[stuck]/nav:opacity-100 lg:min-w-0 lg:max-w-[38%] lg:shrink lg:translate-y-1 lg:group-data-[stuck]/nav:translate-y-0 motion-reduce:transition-none"
          >
            {titleBlock}
          </div>
        )}
        <ul className={cn("no-scrollbar flex gap-1 overflow-x-auto md:gap-4", title ? "lg:ms-auto" : "md:justify-center", chips && "max-md:gap-2 max-md:py-3")}>
          {sections.map((s) => (
            <li key={s.id} className="shrink-0">
              <a
                href={`#${s.id}`}
                aria-current={active === s.id ? "location" : undefined}
                className={cn(
                  "inline-flex items-center text-ink-700 hover:text-ink-900 aria-[current=location]:border-brand-500 aria-[current=location]:font-medium aria-[current=location]:text-primary-700",
                  chips
                    ? "max-md:h-10 max-md:rounded-pill max-md:border max-md:border-ink-300 max-md:px-4 max-md:text-base max-md:font-medium max-md:hover:border-primary-700 max-md:aria-[current=location]:border-primary-700 max-md:aria-[current=location]:bg-primary-700 max-md:aria-[current=location]:text-white md:h-14 md:border-b-2 md:border-transparent md:px-3 md:hover:border-brand-500"
                    : "h-14 border-b-2 border-transparent px-3 hover:border-brand-500",
                )}
              >
                {s.label ?? t(s.key ?? s.id)}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
