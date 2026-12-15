import { Stars } from "@/components/ui/Stars";
import type { GuestReviews } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { BadgeCheck } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";

/** Approved guest reviews of a trip, package or accommodation (clients of completed bookings and staff-entered ones). */
export function GuestReviewsSection({ data, className, limit = 4 }: { data: GuestReviews; className?: string; limit?: number }) {
  const t = useTranslations("reviews");
  const format = useFormatter();
  return (
    <section id="reviews" aria-labelledby="guest-reviews-title" className={cn("scroll-mt-40", className)}>
      <p className="text-eyebrow text-cta-600">{t("guestEyebrow")}</p>
      <h2 id="guest-reviews-title" className="text-h3 mb-6 text-ink-900">{t("guestTitle")}</h2>
      {data.average != null && (
        <div className="flex flex-col gap-2 rounded-card bg-sand-50 p-6 md:p-8">
          <p className="flex items-baseline gap-2">
            <span className="font-display text-[44px] leading-none font-semibold text-ink-900">{format.number(data.average, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</span>
            <span className="text-ink-700">{t("outOf5")}</span>
          </p>
          <p className="flex items-center gap-2 text-sm text-ink-900">
            <Stars rating={data.average} label={t("ratingAria", { rating: data.average })} />
            {t("guestCount", { count: data.count })}
          </p>
        </div>
      )}
      <ul className="mt-6 grid gap-6 md:grid-cols-2">
        {data.items.slice(0, limit).map((r) => {
          const initials = r.author_name.split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase();
          return (
            <li key={r.id}>
              <article className="flex h-full flex-col gap-3 rounded-card border border-ink-100 bg-white p-5 shadow-card">
                <header className="flex items-start gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary-100 font-semibold text-primary-700" aria-hidden>{initials}</span>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-ink-900">{r.author_name}</h3>
                    <p className="text-sm text-ink-500">{[r.author_country, r.travelled_on ? t("travelled", { date: format.dateTime(new Date(r.travelled_on), { month: "long", year: "numeric" }) }) : null].filter(Boolean).join(" · ")}</p>
                  </div>
                  {r.verified && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-pill bg-success/10 px-2 py-0.5 text-xs font-semibold text-success">
                      <BadgeCheck className="size-3.5" aria-hidden /> {t("verified")}
                    </span>
                  )}
                </header>
                <Stars rating={r.rating} size={18} label={t("ratingAria", { rating: r.rating })} />
                {r.title && <p className="font-semibold text-ink-900">{r.title}</p>}
                <blockquote lang={r.locale} className="text-ink-900">“{r.body}”</blockquote>
              </article>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
