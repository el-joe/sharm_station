import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";

export function Pagination({ page, lastPage, pathname, query }: { page: number; lastPage: number; pathname: string; query: Record<string, string> }) {
  const t = useTranslations("pagination");
  if (lastPage <= 1) return null;
  const href = (p: number) => ({ pathname, query: { ...query, ...(p > 1 ? { page: String(p) } : {}) } });
  // Figma: 1 2 3 … 12 (first pages, current neighbourhood, last page).
  const keep = new Set([1, 2, 3, page - 1, page, page + 1, lastPage].filter((p) => p >= 1 && p <= lastPage));
  const pages: (number | "gap")[] = [];
  [...keep].sort((a, b) => a - b).forEach((p, i, all) => {
    if (i > 0 && p - all[i - 1] > 1) pages.push("gap");
    pages.push(p);
  });
  const base = "grid size-11 place-items-center rounded-control border font-semibold";
  return (
    <nav aria-label={t("label")} className="mt-10 flex justify-center">
      <ul className="flex items-center gap-2">
        <li>
          {page > 1 ? (
            <Link href={href(page - 1)} className={cn(base, "border-ink-300 bg-white hover:bg-ink-100")} aria-label={t("previous")}>
              <ChevronLeft className="size-5 rtl:rotate-180" aria-hidden />
            </Link>
          ) : (
            <span className={cn(base, "border-transparent bg-ink-100 text-ink-500")} aria-hidden><ChevronLeft className="size-5 rtl:rotate-180" /></span>
          )}
        </li>
        {pages.map((p, i) =>
          p === "gap" ? (
            <li key={`gap-${i}`} aria-hidden className="grid w-6 place-items-center font-semibold text-ink-700">
              …
            </li>
          ) : (
            <li key={p}>
              <Link href={href(p)} aria-current={p === page ? "page" : undefined} className={cn(base, p === page ? "border-primary-700 bg-primary-700 text-white" : "border-ink-300 bg-white text-ink-900 hover:bg-ink-100")}>
                {p}
              </Link>
            </li>
          ),
        )}
        <li>
          {page < lastPage ? (
            <Link href={href(page + 1)} className={cn(base, "border-ink-300 bg-white hover:bg-ink-100")} aria-label={t("next")}>
              <ChevronRight className="size-5 rtl:rotate-180" aria-hidden />
            </Link>
          ) : (
            <span className={cn(base, "border-transparent bg-ink-100 text-ink-500")} aria-hidden><ChevronRight className="size-5 rtl:rotate-180" /></span>
          )}
        </li>
      </ul>
    </nav>
  );
}
