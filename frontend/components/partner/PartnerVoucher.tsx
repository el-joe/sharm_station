"use client";

import { BookingRooms } from "@/components/booking/BookingRooms";
import { Button } from "@/components/ui/Button";
import { Logo } from "@/components/ui/Logo";
import { api } from "@/lib/api/client";
import type { PartnerBookingDetail } from "@/lib/api/types";
import { useCurrency } from "@/lib/currency";
import { useLocationSearch } from "@/lib/hooks";
import { CONTACT_EMAIL, PHONE_DISPLAY } from "@/lib/site";
import { parseISODate } from "@/lib/utils";
import { Printer } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { use } from "react";
import { customerGroups } from "./CustomersList";
import { usePickupTime, useServiceFacts } from "./serviceFacts";
import { useServiceLabel } from "./PartnerBookings";
import { PartnerData } from "./PartnerStates";
import { CountryLabel } from "./shared";
import { usePartnerQuery } from "./usePartnerQuery";

const PRINT_CSS = `@media print {
  body * { visibility: hidden !important; }
  #ssv-voucher, #ssv-voucher * { visibility: visible !important; }
  #ssv-voucher { position: absolute; inset: 0; box-shadow: none; border: 0; }
  .voucher-actions { display: none !important; }
}`;

/**
 * Printable client voucher, with or without prices (SRS 8.3: "A partner can print a client voucher without prices").
 * Prices shown "with prices" are the customer prices the client pays, never the partner price.
 */
export function PartnerVoucher({ params }: { params: Promise<{ reference: string }> }) {
  const { reference } = use(params);
  const t = useTranslations("partnerPanel.voucher");
  const tt = useTranslations("trip");
  const tr = useTranslations("bookingRooms");
  const tp = useTranslations("buildingPage");
  const format = useFormatter();
  const { format: money } = useCurrency();
  const service = useServiceLabel();
  const dateTime = usePickupTime();
  const withPrices = new URLSearchParams(useLocationSearch()).get("prices") === "1";
  const query = usePartnerQuery(["booking", reference], (o) => api.partnerBooking(reference, o));
  const date = (d: string | null | undefined) => (d ? format.dateTime(parseISODate(d.slice(0, 10)), { weekday: "short", day: "numeric", month: "long", year: "numeric" }) : "");

  return (
    <PartnerData query={query} skeleton="h-[600px]">
      {(b) =>
        !b ? (
          <p className="rounded-card bg-white p-6 text-center">{t("notFound")}</p>
        ) : (
          <>
            <style>{PRINT_CSS}</style>
            <div className="voucher-actions mb-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-ink-700">{withPrices ? t("withPrices") : t("withoutPrices")}</p>
              <Button variant="partner" icon={<Printer className="size-5" aria-hidden />} onClick={() => window.print()}>
                {t("print")}
              </Button>
            </div>
            <article id="ssv-voucher" className="rounded-card border border-ink-100 bg-white p-6 shadow-card md:p-10" aria-labelledby="voucher-title">
              <header className="flex flex-wrap items-start justify-between gap-4 border-b border-ink-100 pb-5">
                <Logo />
                <div className="text-end">
                  <p className="text-xs uppercase tracking-wide text-ink-500">{t("label")}</p>
                  <h1 id="voucher-title" className="text-2xl font-bold text-ink-900">
                    {b.reference}
                  </h1>
                </div>
              </header>
              <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-2">
                <Item label={t("service")} value={`${b.product_title} · ${service(b.service_type)}`} />
                <Item label={t("date")} value={b.check_in ? `${date(b.check_in)} – ${date(b.check_out)}` : b.transfer ? dateTime(b.transfer.pickup_at) : date(b.travel_date)} />
                <Item label={t("client")} value={b.lead.name} />
                <Item label={t("nationality")} value={<CountryLabel code={b.nationality.code} />} />
                <Item label={t("travellers")} value={t("party", { adults: b.adults, children: b.children })} />
              </dl>
              <VoucherFacts booking={b} />
              {(b.route_stops.length > 0 || b.meeting_point) && (
                <section className="mt-6">
                  <h2 className="text-sm font-semibold text-ink-900">{b.route_stops.length ? tt("route") : tt("meetingPoint")}</h2>
                  {b.route_stops.length ? (
                    <ol className="mt-2 list-inside list-decimal text-sm text-ink-700">
                      {b.route_stops.map((stop, i) => (
                        <li key={i}>
                          {tt(`routeKinds.${stop.kind}`)}: <span className="font-medium text-ink-900">{stop.name}</span>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="mt-2 text-sm text-ink-700">{b.meeting_point}</p>
                  )}
                </section>
              )}
              {b.building && (
                <section className="mt-6 text-sm text-ink-700">
                  <h2 className="font-semibold text-ink-900">{b.building.name}</h2>
                  <p>{b.building.address}</p>
                  {b.building.check_in_from && b.building.check_out_until && <p>{tp("rules.times", { in: b.building.check_in_from, out: b.building.check_out_until })}</p>}
                </section>
              )}
              {b.travellers.length > 0 && (
                <section className="mt-6">
                  <h2 className="text-sm font-semibold text-ink-900">{t("names")}</h2>
                  {customerGroups(b).map((g, i) => (
                    <div key={i} className="mt-2 text-sm text-ink-700">
                      {g.room && <h3 className="font-medium text-ink-900">{[tr("room", { n: i + 1, name: [g.room.name, g.room.number].filter(Boolean).join(" ") }), g.room.meal_plan?.name].filter(Boolean).join(" · ")}</h3>}
                      <ul className="list-inside list-disc">
                        {g.customers.map((c, j) => (
                          <li key={j}>
                            {c.first_name} {c.last_name}
                            {c.type === "child" && c.age != null ? ` (${c.age})` : ""}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </section>
              )}
              {b.rooms.some((r) => r.stage_position != null) && <BookingRooms rooms={b.rooms} pricesHidden className="mt-6" />}
              {withPrices && (
                <section className="mt-6">
                  <h2 className="text-sm font-semibold text-ink-900">{t("prices")}</h2>
                  <table className="mt-2 w-full text-sm">
                    <tbody className="divide-y divide-ink-100">
                      {b.lines.map((l, i) => (
                        <tr key={i}>
                          <th scope="row" className="py-2 text-start font-normal text-ink-700">
                            {l.label} × {l.quantity}
                          </th>
                          <td className="py-2 text-end text-ink-900">{money(l.total, { decimals: true })}</td>
                        </tr>
                      ))}
                      <tr>
                        <th scope="row" className="py-2 text-start font-semibold text-ink-900">
                          {t("total")}
                        </th>
                        <td className="py-2 text-end font-bold text-ink-900">{money(b.totals.retail_total, { decimals: true })}</td>
                      </tr>
                    </tbody>
                  </table>
                </section>
              )}
              {b.cancellation_policy && (
                <section className="mt-6 text-sm text-ink-700">
                  <h2 className="font-semibold text-ink-900">{tt("cancellationPolicy")}</h2>
                  <p className="mt-1 whitespace-pre-line">{b.cancellation_policy}</p>
                </section>
              )}
              <footer className="mt-8 border-t border-ink-100 pt-4 text-xs text-ink-500">
                {t("footer", { phone: PHONE_DISPLAY, email: CONTACT_EMAIL })}
              </footer>
            </article>
          </>
        )
      }
    </PartnerData>
  );
}

function VoucherFacts({ booking }: { booking: PartnerBookingDetail }) {
  const facts = useServiceFacts(booking);
  if (!facts.length) return null;
  return (
    <dl className="mt-4 grid gap-4 border-t border-ink-100 pt-4 text-sm sm:grid-cols-2">
      {facts.map((f) => (
        <Item key={f.label} label={f.label} value={f.value} />
      ))}
    </dl>
  );
}

function Item({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-ink-500">{label}</dt>
      <dd className="font-medium text-ink-900">{value}</dd>
    </div>
  );
}
