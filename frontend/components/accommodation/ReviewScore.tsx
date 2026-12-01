import { cn } from "@/lib/utils";
import { useFormatter, useTranslations } from "next-intl";
import { reviewWord } from "./property";

/**
 * Review word + "N Google reviews" + square score badge (Figma PropertyCard, building intro). The score comes from
 * the property's Google rating (CR-4: Google reviews replace on-site reviews).
 */
export function ReviewScore({ rating, total, size = "md", compact, align = "end", className }: { rating: number; total: number; size?: "md" | "lg"; compact?: boolean; align?: "start" | "end"; className?: string }) {
  const t = useTranslations("property");
  const format = useFormatter();
  const score = format.number(rating, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return (
    <div className={cn("flex items-center gap-2", align === "start" && "flex-row-reverse justify-end", className)} data-testid="review-score">
      <div className={cn("leading-tight", align === "start" ? "text-start" : "text-end", compact && "sr-only")}>
        <p className={cn("font-semibold text-ink-900", size === "lg" ? "text-lg" : "text-base")}>{t(`review.${reviewWord(rating)}`)}</p>
        <p className="text-xs text-ink-700">{t("googleReviews", { count: total })}</p>
      </div>
      <p
        className={cn("grid shrink-0 place-items-center rounded-[8px] rounded-bl-none bg-primary-700 font-semibold text-white", size === "lg" ? "size-12 text-lg" : compact ? "size-8 text-sm" : "size-10 text-base")}
      >
        <span className="sr-only">{t("scoreLabel", { score })}</span>
        <span aria-hidden>{score}</span>
      </p>
    </div>
  );
}
