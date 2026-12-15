"use client";

import { Button } from "@/components/ui/Button";
import { api } from "@/lib/api/client";
import type { Locale } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { Star } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

/** Review form of a completed booking (account page): stars, optional title, text. Shown until the client has reviewed it. */
export function BookingReviewForm({ reference, review, accessToken }: { reference: string; review: { can_review: boolean; status: string | null }; accessToken?: string | null }) {
  const t = useTranslations("reviews");
  const locale = useLocale() as Locale;
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  if (!review.can_review && review.status) {
    return <p className="rounded-card border border-ink-100 bg-sand-50 p-4 text-sm text-ink-700">{t("alreadySent", { status: t(`statuses.${review.status}`) })}</p>;
  }
  if (!review.can_review) return null;
  if (state === "sent") return <p role="status" className="rounded-card border border-success/30 bg-success/10 p-4 text-sm text-ink-900">{t("sent")}</p>;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState("sending");
    setError(null);
    try {
      await api.submitReview(reference, { rating, title: title || undefined, body }, { locale, auth: true, accessToken });
      setState("sent");
    } catch (err) {
      setState("error");
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <section aria-labelledby="review-title" className="rounded-card border border-ink-300 bg-white p-5 md:p-6">
      <h3 id="review-title" className="font-display text-2xl font-semibold text-ink-900">{t("writeTitle")}</h3>
      <p className="mt-1 text-sm text-ink-700">{t("writeText")}</p>
      <form onSubmit={submit} className="mt-4 flex flex-col gap-4">
        <fieldset>
          <legend className="text-sm font-semibold text-ink-900">{t("ratingLabel")}</legend>
          <div className="mt-2 flex gap-1" role="radiogroup">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={t("starsOption", { count: n })} onClick={() => setRating(n)} className="grid size-11 place-items-center rounded-control hover:bg-sand-50">
                <Star className={cn("size-7", n <= rating ? "fill-gold-500 text-gold-500" : "text-ink-300")} aria-hidden />
              </button>
            ))}
          </div>
        </fieldset>
        <label className="flex flex-col gap-1 text-sm font-semibold text-ink-900">
          {t("titleLabel")}
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} className="h-11 rounded-control border border-ink-300 px-3 font-normal" />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold text-ink-900">
          {t("bodyLabel")}
          <textarea value={body} onChange={(e) => setBody(e.target.value)} required minLength={10} maxLength={2000} rows={4} className="rounded-control border border-ink-300 p-3 font-normal" />
        </label>
        {error && <p role="alert" className="text-sm text-error">{error}</p>}
        <Button type="submit" disabled={state === "sending" || body.trim().length < 10} className="self-start">{t("submit")}</Button>
      </form>
    </section>
  );
}
