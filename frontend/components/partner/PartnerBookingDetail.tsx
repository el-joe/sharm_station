"use client";

import { BookingRooms } from "@/components/booking/BookingRooms";
import { CancellationRequest } from "@/components/booking/CancellationRequest";
import { PaymentHistory } from "@/components/booking/PaymentHistory";
import { BalancePayment, balanceDue, PaymentSection } from "@/components/booking/PaymentSection";
import { PropertyStars } from "@/components/accommodation/PropertyCard";
import { VoucherDownload } from "@/components/booking/VoucherDownload";
import { AppImage } from "@/components/ui/AppImage";
import { buttonClasses } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Link } from "@/i18n/navigation";
import { api } from "@/lib/api/client";
import type { PartnerBookingDetail as PartnerBookingDetailData } from "@/lib/api/types";
import { useCurrency } from "@/lib/currency";
import { useToday } from "@/lib/hooks";
import { cn, parseISODate } from "@/lib/utils";
import { BadgePercent, FileSearch } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { use, type ReactNode } from "react";
import { CustomersList } from "./CustomersList";
import { ReviewQrCard } from "./ReviewQrCard";
import { usePickupTime, useServiceFacts } from "./serviceFacts";
import { useServiceLabel } from "./PartnerBookings";
import { PartnerData } from "./PartnerStates";
import { CountryLabel, PartnerPageHeader, useCommissionSource } from "./shared";
import { usePartnerQuery } from "./usePartnerQuery";

function Card({ id, title, text, children, actions }: { id: string; title: string; text?: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="rounded-card border border-ink-100 bg-white p-5 shadow-card" aria-labelledby={id}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id={id} className="text-h4 text-ink-900">
            {title}
          </h2>
          {text && <p className="mt-1 text-sm text-ink-500">{text}</p>}
        </div>
        {actions}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** /partner/bookings/[reference] (Figma 255:35331): GET /bookings/{reference} with the partner session (via /api/proxy). */
export function PartnerBookingDetail({ params }: { params: Promise<{ reference: string }> }) {
  const { reference } = use(params);
  const t = useTranslations("partnerPanel.detail");
  const tb = useTranslations("partnerPanel.bookings");
  const ts = useTranslations("partnerPanel.summary");
  const tbk = useTranslations("booking");
  const tp = useTranslations("paymentHistory");
  const tv = useTranslations("voucherDownload");
  const format = useFormatter();
  const { format: money, rest } = useCurrency();
  const today = useToday();
  const service = useServiceLabel();
  const source = useCommissionSource();
  const query = usePartnerQuery(["booking", reference], (o) => api.partnerBooking(reference, o));
  const date = (d: string | null | undefined) => (d ? format.dateTime(parseISODate(d.slice(0, 10)), { day: "numeric", month: "short", year: "numeric" }) : "");

  const dateTime = usePickupTime();

  return (
    <PartnerData query={query} skeleton="h-[600px]">
      {(b) => {
        if (!b)
          return (
            <EmptyState
              icon={<FileSearch aria-hidden />}
              title={t("notFound", { reference })}
              action={
                <Link href="/partner/bookings" className={buttonClasses("partner", "md")}>
                  {t("back")}
                </Link>
              }
            />
          );
        const tot = b.totals;
        const late = Boolean(today && b.balance_due_on && b.due > 0 && b.balance_due_on < today);
        const when = b.check_in ? `${date(b.check_in)} – ${date(b.check_out)}` : b.transfer ? dateTime(b.transfer.pickup_at) : date(b.travel_date);
        const voucherHref = (prices: boolean) => `/partner/bookings/${encodeURIComponent(b.reference)}/voucher?prices=${prices ? 1 : 0}`;
        return (
          <div className="flex flex-col gap-6">
            <PartnerPageHeader
              crumbs={[{ label: tb("crumb"), href: "/partner/bookings" }, { label: b.reference }]}
              title={t("title", { reference: b.reference })}
              subtitle={[b.product_title, when, t("bookedOn", { date: date(b.created_at) })].filter(Boolean).join(" · ")}
              actions={<StatusBadge status={b.payment_status ?? b.status} />}
            />
            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
              <div className="flex min-w-0 flex-col gap-6">
                <Card id="pd-client" title={t("client")}>
                  <dl className="grid gap-4 text-sm sm:grid-cols-2">
                    <Item label={t("name")} value={b.lead.name} />
                    <Item label={t("nationality")} value={<CountryLabel code={b.nationality.code} />} sub={b.nationality.group ? t("group", { group: b.nationality.group.name }) : undefined} />
                    <Item label={t("email")} value={b.lead.email} />
                    <Item label={t("phone")} value={b.lead.phone || "–"} />
                    <Item label={t("travellers")} value={t("party", { adults: b.adults, children: b.children })} />
                    <Item label={t("service")} value={[service(b.service_type), b.booking_type ? tbk(b.booking_type) : null].filter(Boolean).join(" · ")} />
                  </dl>
                </Card>

                <CustomersList booking={b} />

                <ServiceInfo booking={b} />

                {b.rooms.length > 0 && <BookingRooms rooms={b.rooms} />}

                <Card id="pd-items" title={t("items")} text={b.season_name ? t("season", { season: b.season_name }) : undefined}>
                  <div className="overflow-x-auto rounded-image border border-ink-100">
                    <table className="w-full min-w-[520px] text-sm">
                      <thead>
                        <tr className="bg-sand-50 text-xs uppercase tracking-wide text-ink-500">
                          <th scope="col" className="px-3 py-2.5 text-start font-semibold">{t("columns.item")}</th>
                          <th scope="col" className="px-3 py-2.5 text-end font-semibold">{t("columns.qty")}</th>
                          <th scope="col" className="px-3 py-2.5 text-end font-semibold">{t("columns.customer")}</th>
                          <th scope="col" className="px-3 py-2.5 text-end font-semibold">{t("columns.partner")}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-ink-100">
                        {b.lines.map((l, i) => (
                          <tr key={i}>
                            <th scope="row" className="px-3 py-3 text-start font-normal text-ink-900">{l.label}</th>
                            <td className="px-3 py-3 text-end">{l.quantity}</td>
                            <td className="px-3 py-3 text-end text-ink-500">{money(l.total, { decimals: true })}</td>
                            <td className="px-3 py-3 text-end font-semibold">{money(l.partner_total ?? l.total, { decimals: true })}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>

                {balanceDue({ status: b.status, payment_status: b.payment_status, due: b.due, totals: { balance: tot.balance_amount } }) > 0 && (
                  <BalancePayment reference={b.reference} accessToken={null} auth due={b.due} bookingCurrency={b.currency} balanceDueOn={b.balance_due_on} />
                )}

                <PaymentHistory payments={b.payments} title={t("payments")} text={t("paymentsText")} />

                {b.status === "awaiting_payment" && (
                  <PaymentSection
                    reference={b.reference}
                    accessToken={null}
                    auth
                    status={b.status}
                    deposit={tot.deposit_amount}
                    total={tot.total}
                    bookingCurrency={b.currency}
                    createdAt={b.created_at}
                    fallbackOptions={b.payment_options.map((o) => ({ code: o.code ?? String(o.id ?? o.name), name: o.name, type: o.type === "online" ? "online" : "manual" }))}
                  />
                )}
              </div>

              <div className="flex flex-col gap-6">
                <Card id="pd-totals" title={t("totals")}>
                  <dl className="flex flex-col gap-2 text-sm">
                    <Row label={t("customerTotal")} value={<span className="text-ink-500">{money(tot.retail_total, { decimals: true })}</span>} />
                    <Row
                      label={tot.commission_percent ? ts("commission", { percent: tot.commission_percent }) : ts("noCommission")}
                      sub={source(tot.commission_source)}
                      value={<span className="font-semibold text-success">− {money(tot.commission_amount, { decimals: true })}</span>}
                    />
                    <div className="mt-1 flex items-center justify-between gap-3 border-t border-ink-100 pt-3">
                      <dt>
                        <span className="block font-semibold text-ink-900">{t("partnerTotal")}</span>
                        <span className="mt-1 inline-flex h-6 items-center gap-1 rounded-pill bg-partner-100 px-2 text-xs font-semibold text-partner-600">
                          <BadgePercent className="size-3.5" aria-hidden /> {t("partnerPrice")}
                        </span>
                      </dt>
                      <dd className="text-[28px] font-bold leading-9 text-partner-600">{money(tot.partner_total, { decimals: true })}</dd>
                    </div>
                    <div className="mt-1 border-t border-ink-100 pt-3">
                      {b.status === "awaiting_payment" ? (
                        <>
                          <Row label={tot.deposit_percent >= 100 ? ts("payNow") : ts("deposit", { percent: tot.deposit_percent })} value={<span className="font-semibold text-warning">{money(tot.deposit_amount, { decimals: true })}</span>} />
                          {tot.deposit_percent < 100 && (
                            <Row label={b.balance_due_on ? ts("balanceBy", { date: date(b.balance_due_on) }) : ts("balance")} value={money(rest(tot.partner_total, tot.deposit_amount), { decimals: true })} />
                          )}
                        </>
                      ) : (
                        <>
                          <Row label={t("paid")} value={money(b.paid, { decimals: true })} />
                          <Row label={t("balanceDue")} value={<span className={`font-semibold ${late ? "text-error" : "text-warning"}`}>{money(b.due > 0 ? rest(tot.partner_total, b.paid) : 0, { decimals: true })}</span>} />
                          {b.balance_due_on && b.due > 0 && (
                            <p className={`mt-1 text-xs ${late ? "font-semibold text-error" : "text-ink-500"}`}>{late ? t("overdueSince", { date: date(b.balance_due_on) }) : tp("balanceDueOn", { date: date(b.balance_due_on) })}</p>
                          )}
                        </>
                      )}
                    </div>
                  </dl>
                </Card>
                {b.voucher_available ? (
                  <VoucherDownload reference={b.reference} auth variants={["prices", "client"]} tone="partner">
                    <p className="text-sm text-ink-500">
                      {t("printable")}:{" "}
                      <Link href={voucherHref(true)} target="_blank" className="font-semibold text-partner-600 underline">
                        {t("voucherWith")}
                      </Link>
                      {" · "}
                      <Link href={voucherHref(false)} target="_blank" className="font-semibold text-partner-600 underline">
                        {t("voucherWithout")}
                      </Link>
                    </p>
                  </VoucherDownload>
                ) : (
                  <Card id="pd-voucher" title={t("voucher")} text={t("voucherText")}>
                    <div className="flex flex-col gap-3">
                      <p className="text-sm text-ink-700">{tv("notYet")}</p>
                      <Link href={voucherHref(true)} target="_blank" className={buttonClasses("outline", "md", "w-full")}>
                        {t("voucherWith")}
                      </Link>
                      <Link href={voucherHref(false)} target="_blank" className={buttonClasses("partner", "md", "w-full")}>
                        {t("voucherWithout")}
                      </Link>
                    </div>
                  </Card>
                )}
                {b.review_invite && <ReviewQrCard invite={b.review_invite} reference={b.reference} title={b.product_title} />}
                <CancellationRequest reference={b.reference} cancellation={b.cancellation} refunds={b.payments.filter((p) => p.type === "refund")} auth onChange={() => void query.refetch()} />
              </div>
            </div>
          </div>
        );
      }}
    </PartnerData>
  );
}

/** What the clients need on the day: photo, pick-up and route, hotel times, cancellation terms. */
function ServiceInfo({ booking: b }: { booking: PartnerBookingDetailData }) {
  const t = useTranslations("partnerPanel.detail");
  const tt = useTranslations("trip");
  const tp = useTranslations("buildingPage");
  const pickup = b.route_stops.length > 0 || Boolean(b.meeting_point);
  const facts = useServiceFacts(b);
  if (!pickup && !b.building && !b.cancellation_policy && !facts.length) return null;
  return (
    <Card id="pd-service" title={t("serviceInfo")}>
      <div className="flex flex-col gap-5 sm:flex-row">
        {b.product_image && (
          <span className="relative h-40 w-full shrink-0 overflow-hidden rounded-image bg-partner-100 sm:h-36 sm:w-52">
            <AppImage src={b.product_image} alt="" fill sizes="(min-width: 640px) 208px, 100vw" className="object-cover" />
          </span>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-4 text-sm">
          {facts.length > 0 && (
            <dl className="grid gap-3 sm:grid-cols-2">
              {facts.map((f) => (
                <Item key={f.label} label={f.label} value={f.value} />
              ))}
            </dl>
          )}
          {b.building && (
            <div>
              <p className="font-semibold text-ink-900">
                {b.building.name} <PropertyStars stars={b.building.stars} className="align-[-2px]" />
              </p>
              <p className="text-ink-700">{b.building.address}</p>
              {b.building.check_in_from && b.building.check_out_until && <p className="text-ink-700">{tp("rules.times", { in: b.building.check_in_from, out: b.building.check_out_until })}</p>}
            </div>
          )}
          {b.route_stops.length > 0 ? (
            <ol className="flex flex-col gap-2.5" aria-label={tt("route")}>
              {b.route_stops.map((stop, i) => (
                <li key={i} className="flex items-center gap-2.5">
                  <span className={cn("grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold text-white", i === 0 || i === b.route_stops.length - 1 ? "bg-cta-600" : "bg-primary-700")} aria-hidden>
                    {i + 1}
                  </span>
                  <span>
                    <span className="block text-[11px] font-semibold uppercase tracking-wide text-ink-500">{tt(`routeKinds.${stop.kind}`)}</span>
                    <span className="font-semibold text-ink-900">{stop.name}</span>
                  </span>
                </li>
              ))}
            </ol>
          ) : b.meeting_point ? (
            <p>
              <span className="block text-xs text-ink-500">{tt("meetingPoint")}</span>
              <span className="font-medium text-ink-900">{b.meeting_point}</span>
            </p>
          ) : null}
          {b.cancellation_policy && (
            <details className="group">
              <summary className="cursor-pointer font-semibold text-partner-600">{tt("cancellationPolicy")}</summary>
              <p className="mt-2 whitespace-pre-line text-ink-700">{b.cancellation_policy}</p>
            </details>
          )}
        </div>
      </div>
    </Card>
  );
}

function Item({ label, value, sub }: { label: string; value: ReactNode; sub?: string }) {
  return (
    <div>
      <dt className="text-xs text-ink-500">{label}</dt>
      <dd className="font-medium break-words text-ink-900">
        {value}
        {sub && <span className="block text-xs font-normal text-ink-500">{sub}</span>}
      </dd>
    </div>
  );
}

function Row({ label, value, sub }: { label: string; value: ReactNode; sub?: string }) {
  return (
    <div className="flex items-start justify-between gap-3 py-0.5">
      <dt className="text-ink-700">
        {label}
        {sub && <span className="block text-xs text-ink-500">{sub}</span>}
      </dt>
      <dd className="text-ink-900">{value}</dd>
    </div>
  );
}
