"use client";

import { buttonClasses } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import { api } from "@/lib/api/client";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { BookingDetail, BookingStatus, Locale } from "@/lib/api/types";
import { useAuth } from "@/lib/auth";
import { useLocationSearch } from "@/lib/hooks";
import { clearDraft, readBooking, type StoredBooking } from "@/lib/checkout";
import { bookingTitleKind } from "@/lib/booking-title";
import { SITE_NAME, whatsappHref } from "@/lib/site";
import { cn, parseISODate, round2 } from "@/lib/utils";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Mail, Plane } from "lucide-react";
import { AppImage } from "@/components/ui/AppImage";
import { useCurrency } from "@/lib/currency";
import { BookingProgress } from "./BookingProgress";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { use, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { CancellationRequest } from "./CancellationRequest";
import { PaymentHistory } from "./PaymentHistory";
import { parsePaymentReturn, paymentSettled, PaymentReturnBanner } from "./PaymentReturnBanner";
import { BalancePayment, balanceDue, PaymentSection } from "./PaymentSection";
import { BookingRooms } from "./BookingRooms";
import { PriceSummary } from "./PriceSummary";
import { VoucherDownload } from "./VoucherDownload";

/** Booking refetches after a gateway return while the webhook lands (every POLL_MS, at most POLL_MAX loads). */
const POLL_MS = 2500;
const POLL_MAX = 7;

/** Booking confirmation (status: awaiting payment) with deposit due and payment options. */
export function BookingConfirmation({ params }: { params: Promise<{ reference: string }> }) {
  const { reference } = use(params);
  const t = useTranslations("confirmation");
  const tc = useTranslations("checkout");
  const format = useFormatter();
  const { format: money } = useCurrency();
  const locale = useLocale() as Locale;

  const storedRaw = useSyncExternalStore(
    () => () => {},
    () => {
      try {
        return sessionStorage.getItem(`ssv_booking_${reference}`);
      } catch {
        return null;
      }
    },
    () => undefined,
  );
  const stored: StoredBooking | null = useMemo(() => (storedRaw ? readBooking(reference) : null), [storedRaw, reference]);
  // Booking links (e.g. from the confirmation email) carry the access token as ?token=, so the
  // page also works on another device or after the checkout session has ended.
  const urlToken = useSyncExternalStore(
    () => () => {},
    () => new URLSearchParams(window.location.search).get("token"),
    () => null,
  );
  const storedToken = stored && "access_token" in stored ? (stored.access_token ?? null) : null;
  const accessToken = storedToken ?? urlToken;
  const { hasSession, status: authStatus } = useAuth();
  // Back from the payment provider: ?payment=success|cancel|pending|failed (Stripe return URL / PayPal return).
  const paymentReturn = parsePaymentReturn(useLocationSearch());
  const [returnDismissed, setReturnDismissed] = useState(false);
  const awaitingWebhook = (paymentReturn === "success" || paymentReturn === "pending") && !returnDismissed;
  const queryClient = useQueryClient();
  const bookingKey = ["booking", reference, locale, accessToken, hasSession];
  const remote = useQuery({
    queryKey: bookingKey,
    queryFn: () => api.booking(reference, { locale, accessToken, auth: hasSession }),
    enabled: storedRaw !== undefined && authStatus !== "loading",
    // Poll a few times while the gateway webhook confirms the payment.
    refetchInterval: (q) => (awaitingWebhook && !paymentSettled(q.state.data?.payment_status) && q.state.dataUpdateCount < POLL_MAX ? POLL_MS : false),
  });
  const settled = paymentSettled(remote.data?.payment_status);
  // `isFetching` is read so each poll re-renders this component, also when the booking did not change.
  const loads = remote.isFetching ? 0 : (queryClient.getQueryState(bookingKey)?.dataUpdateCount ?? 0);
  const polling = awaitingWebhook && !settled && (remote.isPending || remote.isFetching || loads < POLL_MAX);
  const dismissReturn = () => {
    setReturnDismissed(true);
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete("payment");
      window.history.replaceState(window.history.state, "", url);
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    if (stored) clearDraft();
  }, [stored]);

  // The server title is neutral when it could not read the booking (no session cookie / ?token=):
  // follow the status once it is known here (received / confirmed / cancelled).
  const loadedStatus: BookingStatus | null = remote.data?.status ?? (stored ? "awaiting_payment" : null);
  useEffect(() => {
    const kind = bookingTitleKind(loadedStatus);
    if (!kind) return;
    const key = kind === "confirmed" ? "metaTitleConfirmed" : kind === "cancelled" ? "metaTitleCancelled" : "metaTitleReceived";
    document.title = `${t(key, { reference })} | ${SITE_NAME}`;
  }, [loadedStatus, reference, t]);

  if (storedRaw === undefined || (remote.isPending && !stored)) {
    return <div className="h-[500px] animate-pulse rounded-card bg-ink-100" aria-hidden />;
  }

  const title = remote.data?.product_title ?? stored?.draft.product.title;
  const deposit = remote.data?.totals.deposit ?? stored?.totals.deposit;
  const total = remote.data?.totals.total ?? stored?.totals.total;
  const email = remote.data?.lead.email ?? stored?.lead.email;
  const options = remote.data?.payment_options ?? stored?.payment_options ?? [];
  const status: BookingStatus = remote.data?.status ?? "awaiting_payment";
  const isConfirmed = status === "confirmed" || status === "fully_paid" || status === "completed";
  // A promo code was applied by the server: show it against the quote the visitor saw.
  const storedDetail = stored && "service_type" in stored ? (stored as unknown as BookingDetail) : null;
  const couponCode = remote.data?.coupon_code ?? storedDetail?.coupon_code ?? null;
  const couponAmount = stored && couponCode ? round2(stored.draft.quote.total - (total ?? stored.draft.quote.total)) : 0;
  const couponDiscount = couponCode && couponAmount > 0 ? { code: couponCode, amount: couponAmount } : null;
  const date = stored?.draft.travel_date ?? stored?.draft.check_in ?? remote.data?.travel_date ?? remote.data?.check_in;

  if (!title) {
    return (
      <div className="rounded-card border border-ink-100 bg-white p-8 text-center shadow-card">
        <h1 className="text-h2 text-ink-900">{t("lookupTitle")}</h1>
        <p className="mt-2 text-ink-700">{t("lookupText", { reference })}</p>
        <Link href="/" className={buttonClasses("cta", "md", "mt-6")}>{t("home")}</Link>
      </div>
    );
  }

  const b = remote.data ?? null;
  // Do not offer "Pay now" again while a returned payment is still being confirmed.
  const hidePayment = awaitingWebhook && !settled;
  const inReview = !isConfirmed && (status === "awaiting_receipt_review" || b?.payment_status === "awaiting_receipt_review");
  const image = b?.product_image ?? stored?.draft.product.image ?? null;
  const adults = b?.adults ?? stored?.draft.adults ?? 0;
  const children = b?.children ?? stored?.draft.children ?? 0;
  const dateText = date ? format.dateTime(parseISODate(date), { day: "numeric", month: "long", year: "numeric" }) : null;
  const heading = isConfirmed ? t("titleConfirmed") : inReview ? t("titleReview") : status === "awaiting_payment" ? t("titlePay") : t("title");
  const intro = isConfirmed
    ? email ? t("introConfirmed", { email }) : t("textConfirmed")
    : inReview
      ? t("introReview", { reference })
      : status === "awaiting_payment"
        ? total != null && deposit != null && total > 0 && deposit >= total ? t("introPayFull", { reference }) : t("introPay", { reference })
        : t("text");
  const progress = isConfirmed ? 4 : status === "awaiting_payment" && !inReview ? 3 : null;
  const party = tc("party", { adults, children });
  const rows: { label: string; value: string }[] = [
    ...(dateText ? [{ label: t("rowDate"), value: [dateText, b?.booking_type ? tc(`type.${b.booking_type}`) : null].filter(Boolean).join(" · ") }] : []),
    { label: t("rowTravellers"), value: party },
    ...(b && !b.prices_hidden && total != null ? [{ label: t("rowTotal"), value: money(total) }] : []),
    ...(b && !b.prices_hidden && b.paid != null && b.paid > 0 ? [{ label: t("rowPaid"), value: money(b.paid) }] : []),
    ...(b && !b.prices_hidden && b.due != null && b.due > 0 ? [{ label: t("rowDue"), value: b.balance_due_on ? `${money(b.due)} · ${format.dateTime(parseISODate(b.balance_due_on), { day: "numeric", month: "short", year: "numeric" })}` : money(b.due) }] : []),
  ];
  const detailRows = (
    <dl className="mt-4 flex flex-col gap-3 text-sm">
      {rows.map((r) => (
        <div key={r.label} className="flex justify-between gap-4">
          <dt className="text-ink-700">{r.label}</dt>
          <dd className="text-end text-ink-900">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
  const panel = "rounded-card border border-ink-300 bg-white p-5 md:p-6";

  // Unpaid stay cancelled without a customer request: the room hold expired (or staff released it) and the nights
  // are free again (Figma "Accommodation · Hold expired", 121:324601).
  const released = b?.service_type === "room" && status === "cancelled" && !b.cancellation?.requested_at && !(b.paid && b.paid > 0);
  if (b && released) {
    const searchQuery: Record<string, string> = { adults: String(adults) };
    if (b.check_in) searchQuery.check_in = b.check_in;
    if (b.check_out) searchQuery.check_out = b.check_out;
    if (children) searchQuery.children = String(children);
    const stay = b.check_in && b.check_out ? format.dateTimeRange(parseISODate(b.check_in), parseISODate(b.check_out), { day: "numeric", month: "short", year: "numeric" }) : dateText;
    const releasedRows = [
      { label: t("releasedProduct"), value: b.product_title },
      ...(stay ? [{ label: t("releasedStay"), value: stay }] : []),
      { label: t("rowTravellers"), value: party },
      ...(!b.prices_hidden && total != null ? [{ label: t("releasedTotal"), value: t("notReserved", { amount: money(total) }) }] : []),
      { label: t("releasedPayment"), value: t("notConfirmed") },
    ];
    return (
      <div className="flex flex-col gap-6" data-testid="hold-expired">
        <header>
          <p className="text-sm text-ink-700">{tc("crumb")}</p>
          <h1 className="text-h1 mt-6 text-ink-900 lg:mt-8">{t("releasedTitle")}</h1>
          <p className="mt-3 text-ink-700 lg:text-lg">{t("releasedIntro")}</p>
        </header>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_384px]">
          <div className="flex min-w-0 flex-col gap-6">
            <div className="rounded-image bg-sand-50 p-4" role="status">
              <p className="font-semibold text-ink-900">{t("releasedNoticeTitle")}</p>
              <p className="mt-1 text-sm text-ink-700">{t("releasedNoticeText")}</p>
            </div>
            <section aria-labelledby="again-title" className={panel}>
              <h2 id="again-title" className="font-display text-[28px] font-semibold leading-9 text-ink-900">{t("againTitle")}</h2>
              <p className="mt-3 text-ink-700">{[b.product_title, stay, party].filter(Boolean).join(" · ")}</p>
              <Link href={{ pathname: "/accommodation", query: searchQuery }} className={buttonClasses("cta", "lg", "mt-4 w-full")}>{t("againCta")}</Link>
              <p className="mt-3 text-sm text-ink-700">{t("againNote")}</p>
            </section>
            <section aria-labelledby="paid-title" className={panel}>
              <h2 id="paid-title" className="font-display text-[28px] font-semibold leading-9 text-ink-900">{t("paidTitle")}</h2>
              <p className="mt-3 text-ink-700">{t("paidText")}</p>
              <a href={whatsappHref(`${reference}: `)} target="_blank" rel="noopener noreferrer" className={buttonClasses("outline", "lg", "mt-4")}>{t("paidCta")}</a>
            </section>
          </div>
          <aside className={cn(panel, "self-start")} aria-labelledby="released-title">
            <h2 id="released-title" className="font-display text-[28px] font-semibold leading-9 text-ink-900">{t("releasedRequest", { reference })}</h2>
            <dl className="mt-4 flex flex-col gap-3 text-sm">
              {releasedRows.map((r) => (
                <div key={r.label} className="flex justify-between gap-4">
                  <dt className="text-ink-700">{r.label}</dt>
                  <dd className="text-end text-ink-900">{r.value}</dd>
                </div>
              ))}
            </dl>
          </aside>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <header>
        <p className="text-sm text-ink-700">{tc("crumb")}</p>
        <h1 className="text-h1 mt-6 text-ink-900 lg:mt-8">{heading}</h1>
        <p className="mt-3 text-ink-700 lg:text-lg">{intro}</p>
      </header>
      {progress && <BookingProgress current={progress as 3 | 4} />}
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={status} />
        {b?.payment_status && b.payment_status !== status && <StatusBadge status={b.payment_status} />}
      </div>
      {paymentReturn && !returnDismissed && <PaymentReturnBanner state={paymentReturn} settled={settled} polling={polling} onCheck={() => void remote.refetch()} onDismiss={dismissReturn} />}

      {isConfirmed && (
        <>
          <div className={cn("grid gap-6", image && "lg:grid-cols-[minmax(0,563fr)_minmax(0,613fr)]")}>
            {image && (
              <span className="relative block min-h-[240px] overflow-hidden rounded-card bg-ink-100 lg:min-h-[360px]">
                <AppImage src={image} alt="" fill sizes="(min-width: 1024px) 560px, 100vw" className="object-cover" />
              </span>
            )}
            <section aria-labelledby="booking-title" className={panel}>
              <h2 id="booking-title" className="font-display text-[28px] font-semibold leading-9 text-ink-900">{t("yourBooking", { reference })}</h2>
              <p className="mt-3 text-ink-700">{title}</p>
              {detailRows}
            </section>
          </div>
          {b && !hidePayment && balanceDue(b) > 0 && b.balance_due_on && (
            <div className="rounded-image bg-primary-100 p-4">
              <p className="font-semibold text-ink-900">{t("nextStepTitle", { date: format.dateTime(parseISODate(b.balance_due_on), { day: "numeric", month: "long" }) })}</p>
              <p className="mt-1 text-sm text-ink-700">{t("nextStepText", { amount: money(balanceDue(b)) })}</p>
            </div>
          )}
          {hasSession && (
            <div className="flex flex-wrap gap-4">
              <Link href="/account/bookings" className={buttonClasses("outline", "lg")}>{t("goToBookings")}</Link>
            </div>
          )}
        </>
      )}

      <div className={cn("grid gap-6", !isConfirmed && "lg:grid-cols-[minmax(0,1fr)_384px]")}>
        <div className="flex min-w-0 flex-col gap-6">
          {!isConfirmed && email && (
            <p className="flex items-center gap-2 text-sm text-ink-700">
              <Mail className="size-4" aria-hidden /> {t("emailSent", { email })}
            </p>
          )}
          {!hidePayment && (
          <PaymentSection
            reference={reference}
            accessToken={accessToken}
            auth={hasSession}
            status={status}
            deposit={deposit ?? 0}
            total={total ?? 0}
            bookingCurrency={remote.data?.totals.currency ?? stored?.totals.currency ?? "EUR"}
            dueAt={remote.data?.payment_due_at ?? null}
            createdAt={remote.data?.created_at ?? (stored?.draft.created_at ? new Date(stored.draft.created_at).toISOString() : null)}
            fallbackOptions={options}
          />
          )}

          {b && !hidePayment && balanceDue(b) > 0 && (
            <BalancePayment reference={reference} accessToken={accessToken} auth={hasSession} due={balanceDue(b)} bookingCurrency={b.totals.currency} balanceDueOn={b.balance_due_on} />
          )}

          {b?.rooms && b.rooms.length > 0 && <BookingRooms rooms={b.rooms} pricesHidden={b.prices_hidden} />}

          {b?.stay_location && b.check_in && status !== "cancelled" && (
            <section aria-labelledby="transfer-title" className={panel} data-testid="stay-transfer">
              <h2 id="transfer-title" className="flex items-center gap-2 font-display text-[28px] font-semibold leading-9 text-ink-900">
                <Plane className="size-6 text-primary-700" aria-hidden /> {t("transferTitle")}
              </h2>
              <p className="mt-3 text-ink-700">{t("transferText", { place: b.stay_location.name })}</p>
              <Link
                href={{
                  pathname: "/transfers",
                  query: {
                    to: b.stay_location.name,
                    to_lat: String(b.stay_location.lat),
                    to_lng: String(b.stay_location.lng),
                    date: b.check_in,
                    ...(b.check_out ? { return: b.check_out } : {}),
                    passengers: String(Math.max(1, adults + children)),
                  },
                }}
                className={buttonClasses("outline", "lg", "mt-4")}
              >
                {t("transferCta")}
              </Link>
            </section>
          )}

          {b?.voucher_available && <VoucherDownload reference={reference} accessToken={accessToken} auth={hasSession} variants={[b.prices_hidden ? "client" : "prices"]} tone="cta" />}

          {b && !b.prices_hidden && (b.payments?.length || status !== "awaiting_payment") ? (
            <PaymentHistory payments={b.payments ?? []} paid={b.paid} due={b.due} balanceDueOn={b.balance_due_on} />
          ) : null}

          {isConfirmed && (
            <section aria-labelledby="next-title" className={panel}>
              <h2 id="next-title" className="font-display text-[28px] font-semibold leading-9 text-ink-900">{t("nextTitle")}</h2>
              <ol className="mt-4 flex list-inside list-decimal flex-col gap-3 text-ink-700">
                <li>{t("next1")}</li>
                <li>{t("next2")}</li>
                <li>{t("next3")}</li>
              </ol>
              <a href={whatsappHref(`${reference}: `)} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex min-h-11 items-center font-semibold text-primary-700 hover:underline">{t("askWhatsapp")}</a>
            </section>
          )}

          <CancellationRequest
            reference={reference}
            cancellation={remote.data?.cancellation ?? storedDetail?.cancellation ?? null}
            refunds={b?.payments?.filter((p) => p.type === "refund")}
            accessToken={accessToken}
            auth={hasSession}
            onChange={() => void remote.refetch()}
          />
        </div>
        {!isConfirmed && (
          <aside className="flex flex-col gap-4 lg:sticky lg:top-36 lg:self-start" aria-label={tc("summaryTitle")}>
            {image && (
              <span className="relative block h-[180px] overflow-hidden rounded-card bg-ink-100">
                <AppImage src={image} alt="" fill sizes="(min-width: 1024px) 384px, 100vw" className="object-cover" />
              </span>
            )}
            <div className={panel}>
              <h2 className="font-display text-[28px] font-semibold leading-9 text-ink-900">{title}</h2>
              {stored ? (
                <>
                  <p className="mt-2 text-sm text-ink-700">{[dateText, party].filter(Boolean).join(" · ")}</p>
                  <div className="mt-4"><PriceSummary quote={stored.draft.quote} discount={couponDiscount} /></div>
                </>
              ) : (
                detailRows
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
