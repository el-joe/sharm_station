"use client";

import { Button, buttonClasses } from "@/components/ui/Button";
import type { PartnerReviewInvite } from "@/lib/api/types";
import { parseISODate } from "@/lib/utils";
import { Check, Copy, Download, MessageCircle, QrCode, Star, X } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Chip } from "./shared";

/**
 * Review QR code of a booking: the partner opens it full screen, each customer scans it with their phone and reviews
 * the trip, stay or transfer. Also as an image to download, a link to copy and a WhatsApp message.
 */
export function ReviewQrCard({ invite, reference, title }: { invite: PartnerReviewInvite; reference: string; title: string }) {
  const t = useTranslations("partnerPanel.reviewQr");
  const format = useFormatter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(id);
  }, [copied]);

  if (invite.state === "unavailable") return null;
  const opens = invite.opens_on ? format.dateTime(parseISODate(invite.opens_on), { day: "numeric", month: "short", year: "numeric" }) : "";
  const image = (className: string) => (
    // A data URI from the API: next/image has nothing to optimise.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={invite.qr_code} alt={t("alt", { reference })} className={className} />
  );

  return (
    <section className="rounded-card border border-ink-100 bg-white p-5 shadow-card" aria-labelledby="review-qr-title" data-testid="review-qr">
      <h2 id="review-qr-title" className="text-h4 text-ink-900">
        {t("title")}
      </h2>
      <p className="mt-1 text-sm text-ink-500">{t("text")}</p>
      <div className="mt-4 flex items-center gap-3.5">
        <button type="button" onClick={() => dialog.current?.showModal()} aria-label={t("show")} className="shrink-0 rounded-image border border-ink-100 p-1.5 hover:border-partner-600">
          {image("size-[104px]")}
        </button>
        <div className="flex flex-col items-start gap-2">
          <Chip icon={<Star aria-hidden />} tone="partner">
            {t("received", { received: invite.received, count: invite.limit })}
          </Chip>
          <p className="text-xs text-ink-700">{invite.state === "too_early" ? t("opensOn", { date: opens }) : invite.state === "full" ? t("full") : t("open")}</p>
        </div>
      </div>
      <div className="mt-4 flex flex-col gap-2.5">
        <Button variant="partner" onClick={() => dialog.current?.showModal()} icon={<QrCode className="size-5" aria-hidden />}>
          {t("show")}
        </Button>
        <Button
          variant="outline"
          className="border-partner-600 text-partner-600 hover:bg-partner-100"
          icon={copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(invite.url);
              setCopied(true);
            } catch {
              // Clipboard blocked: show the link so it can be copied by hand.
              window.prompt(t("copy"), invite.url);
            }
          }}
        >
          <span aria-live="polite">{copied ? t("copied") : t("copy")}</span>
        </Button>
      </div>

      <dialog
        ref={dialog}
        aria-labelledby="review-qr-full"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
        className="m-auto max-h-[96dvh] w-[min(560px,calc(100vw-24px))] overflow-y-auto rounded-panel bg-white p-0 text-ink-900 backdrop:bg-brand-navy-900/70"
      >
        <div className="flex flex-col items-center gap-4 p-5 text-center sm:p-8">
          <h2 id="review-qr-full" className="font-display text-2xl font-semibold sm:text-[28px]">
            {t("scanTitle")}
          </h2>
          <p className="font-semibold text-ink-700">{title}</p>
          <div className="w-full max-w-[380px] rounded-[20px] border-[3px] border-partner-600 bg-white p-3">{image("h-auto w-full")}</div>
          <p className="text-sm text-ink-500">{invite.state === "too_early" ? t("opensOn", { date: opens }) : t("scanText")}</p>
          <div className="flex flex-wrap justify-center gap-2.5">
            <a href={invite.qr_code} download={`review-${reference}.png`} className={buttonClasses("partner", "md")}>
              <Download className="size-5" aria-hidden /> {t("download")}
            </a>
            <a href={`https://wa.me/?text=${encodeURIComponent(`${t("shareText", { title })} ${invite.url}`)}`} target="_blank" rel="noopener noreferrer" className={buttonClasses("outline", "md")}>
              <MessageCircle className="size-5" aria-hidden /> WhatsApp
            </a>
            <Button variant="ghost" onClick={() => dialog.current?.close()} icon={<X className="size-5" aria-hidden />}>
              {t("close")}
            </Button>
          </div>
        </div>
      </dialog>
    </section>
  );
}
