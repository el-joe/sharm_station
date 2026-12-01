import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";

/**
 * In-page anchor navigation (Overview, Gallery, …, Book). Labels come from `trip.nav.{key}` unless a section passes
 * its own `label`. `chips` (property page) shows pill chips below md instead of underlined tabs.
 */
export function SectionNav({ sections, variant = "tabs" }: { sections: { id: string; key?: string; label?: string }[]; variant?: "tabs" | "chips" }) {
  const t = useTranslations("trip.nav");
  const chips = variant === "chips";
  return (
    <nav aria-label={t("label")} className="sticky top-16 z-20 border-b border-ink-100 bg-white lg:top-[116px]">
      <ul className={cn("container-page no-scrollbar flex gap-1 overflow-x-auto md:justify-center md:gap-4", chips && "max-md:gap-2 max-md:py-3")}>
        {sections.map((s) => (
          <li key={s.id} className="shrink-0">
            <a
              href={`#${s.id}`}
              className={cn(
                "inline-flex items-center text-ink-700 hover:text-ink-900",
                chips
                  ? "max-md:h-9 max-md:rounded-pill max-md:border max-md:border-ink-300 max-md:px-4 max-md:text-sm max-md:font-medium max-md:hover:border-primary-700 md:h-14 md:border-b-2 md:border-transparent md:px-3 md:hover:border-brand-500"
                  : "h-14 border-b-2 border-transparent px-3 hover:border-brand-500",
              )}
            >
              {s.label ?? t(s.key ?? s.id)}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
