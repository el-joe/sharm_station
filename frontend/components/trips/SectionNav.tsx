"use client";

import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

/**
 * In-page anchor navigation (Overview, Gallery, …, Book). Labels come from `trip.nav.{key}` unless a section passes
 * its own `label`. `chips` (property page) shows pill chips below md instead of underlined tabs.
 */
export function SectionNav({ sections, variant = "tabs", title }: { sections: { id: string; key?: string; label?: string }[]; variant?: "tabs" | "chips"; /** Kept in view while scrolling (property name). */ title?: string }) {
  const t = useTranslations("trip.nav");
  const chips = variant === "chips";
  // Scroll-spy: the section nearest the top of the viewport is marked current (Figma: orange underline).
  const [active, setActive] = useState(sections[0]?.id);
  const ids = sections.map((s) => s.id).join(",");
  useEffect(() => {
    const els = ids.split(",").map((id) => document.getElementById(id)).filter((e): e is HTMLElement => !!e);
    if (!els.length) return;
    const onScroll = () => {
      const line = 200;
      let current = els[0].id;
      for (const el of els) if (el.getBoundingClientRect().top <= line) current = el.id;
      setActive(current);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [ids]);
  return (
    <nav aria-label={t("label")} className="sticky top-[var(--header-h,65px)] z-20 border-b border-ink-100 bg-white">
      <div className={cn("container-page", title && "md:flex md:items-center md:gap-6")}>
      {title && <p className="truncate pt-3 font-display text-lg font-semibold text-ink-900 md:max-w-[40%] md:pt-0">{title}</p>}
      <ul className={cn("no-scrollbar flex gap-1 overflow-x-auto md:gap-4", title ? "md:ms-auto" : "md:justify-center", chips && "max-md:gap-2 max-md:py-3")}>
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
