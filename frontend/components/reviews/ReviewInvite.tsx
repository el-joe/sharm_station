"use client";

import { AppImage } from "@/components/ui/AppImage";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { api, ApiError } from "@/lib/api/client";
import type { Locale } from "@/lib/api/types";
import { useLocationSearch } from "@/lib/hooks";
import { parseISODate } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { CalendarClock, CircleCheck, Link2Off } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { use, useState, type FormEvent, type ReactNode } from "react";
import { StarInput } from "./StarInput";

/** Public review form of one booking: product, stars, name and text. Never shows who booked or any price. */
export function ReviewInvite({ params }: { params: Promise<{ reference: string }> }) {
  const { reference } = use(params);
  const t = useTranslations("reviewInvite");
  const tr = useTranslations("reviews");
  const format = useFormatter();
  const locale = useLocale() as Locale;
  const code = new URLSearchParams(useLocationSearch()).get("code") ?? "";
  const [rating, setRating] = useState(0);
  const [name, setName] = useState("");
  const [body, setBody] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [tried, setTried] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const invite = useQuery({
    queryKey: ["review-invite", reference, code, locale],
    queryFn: ({ signal }) => api.reviewInvite(reference, code, { locale, signal }),
    enabled: code !== "",
    retry: (count, err) => !(err instanceof ApiError && err.status === 404) && count < 1,
  });
  const data = invite.data;

  const missing = {
    rating: rating ? undefined : t("ratingRequired"),
    name: name.trim().length < 2 ? t("nameRequired") : undefined,
    body: body.trim().length < 10 ? t("bodyRequired") : undefined,
  };
  const shown: Partial<typeof missing> = tried ? missing : {};

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (Object.values(missing).some(Boolean)) return;
    setError(null);
    setState("sending");
    try {
      await api.submitReviewInvite(reference, code, { rating, author_name: name.trim(), body: body.trim() }, { locale });
      setState("sent");
    } catch (err) {
      setState("idle");
      setError(err instanceof ApiError && err.isValidation ? (Object.values(err.errors).flat()[0] ?? t("error")) : t("error"));
    }
  };

  const message = (icon: ReactNode, title: string, text: string) => (
    <div className="flex flex-col items-center gap-3 p-8 text-center" role="status">
      <span className="grid size-14 place-items-center rounded-full bg-partner-100 text-partner-600 [&_svg]:size-7">{icon}</span>
      <h1 className="font-display text-2xl font-semibold text-ink-900">{title}</h1>
      <p className="max-w-sm text-ink-700">{text}</p>
    </div>
  );

  const content = () => {
    if (invite.isPending && code) return <div className="h-[420px] animate-pulse bg-ink-100" aria-busy="true" />;
    if (!data) return message(<Link2Off aria-hidden />, t("invalidTitle"), invite.isError && !(invite.error instanceof ApiError && invite.error.status === 404) ? t("error") : t("invalidText"));
    if (state === "sent") return message(<CircleCheck aria-hidden />, t("sentTitle"), t("sentText"));
    if (data.state === "too_early") return message(<CalendarClock aria-hidden />, t("earlyTitle"), t("earlyText", { date: data.opens_on ? format.dateTime(parseISODate(data.opens_on), { day: "numeric", month: "long", year: "numeric" }) : "" }));
    if (data.state !== "open") return message(<CircleCheck aria-hidden />, t(data.state === "full" ? "fullTitle" : "closedTitle"), t(data.state === "full" ? "fullText" : "closedText"));
    return (
      <form onSubmit={submit} noValidate className="flex flex-col gap-5 p-5 md:p-7">
        <div>
          <h1 className="font-display text-[26px] font-semibold leading-8 text-ink-900">{t("title")}</h1>
          <p className="mt-1 text-sm text-ink-700">{data.product?.title}</p>
        </div>
        <div className="flex flex-col items-center gap-1">
          <StarInput value={rating} onChange={setRating} label={tr("ratingLabel")} large />
          {shown.rating && <p role="alert" className="text-sm text-error">{shown.rating}</p>}
        </div>
        <Field label={t("name")} htmlFor="ri-name" required error={shown.name}>
          <Input id="ri-name" aria-invalid={Boolean(shown.name) || undefined} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="name" placeholder={t("namePlaceholder")} />
        </Field>
        <Field label={tr("bodyLabel")} htmlFor="ri-body" required error={shown.body}>
          <Textarea id="ri-body" aria-invalid={Boolean(shown.body) || undefined} rows={5} value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} placeholder={t("bodyPlaceholder")} />
        </Field>
        {error && (
          <p role="alert" className="rounded-image bg-error-100 p-3 text-sm text-error">
            {error}
          </p>
        )}
        <Button type="submit" variant="partner" size="lg" loading={state === "sending"} className="w-full">
          {tr("submit")}
        </Button>
        <p className="text-center text-xs text-ink-500">{t("note")}</p>
      </form>
    );
  };

  return (
    <div className="mx-auto max-w-xl overflow-hidden rounded-card border border-ink-100 bg-white shadow-card">
      {data?.image && (
        <div className="relative h-44 bg-ink-100 md:h-56">
          <AppImage src={data.image} alt="" fill sizes="(min-width: 640px) 576px, 100vw" className="object-cover" priority />
        </div>
      )}
      {content()}
    </div>
  );
}
