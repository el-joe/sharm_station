"use client";

import { Flag } from "@/components/nationality/NationalityCombobox";
import { buttonClasses } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Field";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Link } from "@/i18n/navigation";
import { api } from "@/lib/api/client";
import type { BookingStatus, PartnerBooking, PaymentStatus } from "@/lib/api/types";
import { useCurrency } from "@/lib/currency";
import { useToday } from "@/lib/hooks";
import { parseISODate } from "@/lib/utils";
import { ChevronLeft, ChevronRight, Download, Search } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { PartnerData } from "./PartnerStates";
import { PartnerPageHeader } from "./shared";
import { usePartnerQuery } from "./usePartnerQuery";

const SERVICES = ["trip", "nile_trip", "package", "accommodation", "transfer"] as const;
const STATUSES: BookingStatus[] = ["awaiting_payment", "awaiting_receipt_review", "confirmed", "fully_paid", "completed", "cancelled", "refunded"];
const PAYMENTS: PaymentStatus[] = ["awaiting_payment", "awaiting_receipt_review", "proof_rejected", "deposit_paid", "fully_paid", "refunded"];

export function useServiceLabel() {
  const ts = useTranslations("service");
  return (s: string) => (s === "nile_trip" ? ts("nile") : ["trip", "nile", "package", "accommodation", "room", "transfer"].includes(s) ? ts(s as "trip") : s);
}

/** Bookings table (desktop) / card list (mobile), Figma 254:35395. Rows open the booking detail. */
export function PartnerBookingsTable({ rows, showCustomer = false }: { rows: PartnerBooking[]; showCustomer?: boolean }) {
  const t = useTranslations("partnerPanel.bookings.columns");
  const format = useFormatter();
  const { format: money } = useCurrency();
  const service = useServiceLabel();
  const date = (d: string | null) => (d ? format.dateTime(parseISODate(d.slice(0, 10)), { day: "numeric", month: "short", year: "numeric" }) : "–");
  const href = (r: PartnerBooking) => `/partner/bookings/${encodeURIComponent(r.reference)}`;
  return (
    <>
      <div className="hidden overflow-x-auto rounded-image border border-ink-100 md:block">
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="bg-ink-100 text-xs uppercase tracking-wide text-ink-500">
              {(["reference", "client", "service", "date", ...(showCustomer ? (["customer"] as const) : []), "total", "status"] as const).map((k) => (
                <th key={k} scope="col" className={`px-3 py-2.5 font-semibold ${k === "total" || k === "customer" ? "text-end" : "text-start"}`}>
                  {k === "total" && showCustomer ? t("partner") : t(k)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {rows.map((r) => (
              <tr key={r.reference} className="hover:bg-sand-50">
                <th scope="row" className="px-3 py-3 text-start font-semibold whitespace-nowrap text-ink-900">
                  <Link href={href(r)} className="hover:underline">
                    {r.reference}
                  </Link>
                </th>
                <td className="px-3 py-3">
                  <span className="block font-medium text-ink-900">{r.lead_name}</span>
                  {r.nationality_code && (
                    <span className="text-xs text-ink-500">
                      <Flag code={r.nationality_code} /> {r.nationality_code}
                    </span>
                  )}
                </td>
                <td className="max-w-64 px-3 py-3">
                  <span className="line-clamp-2 text-ink-900">{r.product_title}</span>
                  <span className="text-xs text-ink-500">{service(r.service_type)}</span>
                </td>
                <td className="px-3 py-3 whitespace-nowrap">{date(r.travel_date)}</td>
                {showCustomer && <td className="px-3 py-3 text-end whitespace-nowrap text-ink-500">{money(r.retail_total, { decimals: true })}</td>}
                <td className="px-3 py-3 text-end font-semibold whitespace-nowrap text-ink-900">
                  {money(r.partner_total, { decimals: true })}
                  <BalanceDue booking={r} />
                </td>
                <td className="px-3 py-3">
                  <StatusBadge status={r.payment_status ?? r.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="flex flex-col gap-3 md:hidden">
        {rows.map((r) => (
          <li key={r.reference}>
            <Link href={href(r)} className="flex items-center gap-3 rounded-image border border-ink-100 bg-white p-4 hover:bg-sand-50">
              <span className="min-w-0 flex-1">
                <span className="flex items-start justify-between gap-3">
                  <span className="font-semibold text-ink-900">{r.reference}</span>
                  <StatusBadge status={r.payment_status ?? r.status} />
                </span>
                <span className="mt-1 block font-medium text-ink-900">{r.product_title}</span>
                <span className="block text-sm text-ink-700">
                  {r.nationality_code && <Flag code={r.nationality_code} />} {[r.lead_name, date(r.travel_date)].filter(Boolean).join(" · ")}
                </span>
                <span className="mt-1 block text-sm">
                  <span className="text-ink-500">{t("total")}: </span>
                  <span className="font-semibold text-ink-900">{money(r.partner_total, { decimals: true })}</span>
                  <BalanceDue booking={r} />
                </span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-ink-500 rtl:rotate-180" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Balance still to pay once the deposit is in, with its due date; red when it is late. */
function BalanceDue({ booking: r }: { booking: PartnerBooking }) {
  const t = useTranslations("partnerPanel.bookings");
  const format = useFormatter();
  const { format: money } = useCurrency();
  const today = useToday();
  if (r.payment_status !== "deposit_paid" || r.balance <= 0 || !r.balance_due_on) return null;
  const late = Boolean(today && r.balance_due_on < today);
  return (
    <span className={`block text-xs font-medium ${late ? "text-error" : "text-ink-500"}`}>
      {t(late ? "balanceLate" : "balanceBy", { amount: money(r.balance, { decimals: true }), date: format.dateTime(parseISODate(r.balance_due_on), { day: "numeric", month: "short" }) })}
    </span>
  );
}

const PER_PAGE = 10;

/** CSV (opens in Excel) of the bookings currently listed. */
function downloadCsv(rows: PartnerBooking[], headers: string[], cells: (r: PartnerBooking) => (string | number)[]) {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const csv = [headers, ...rows.map(cells)].map((line) => line.map(esc).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `partner-bookings-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

/** /partner/bookings (Figma 254:35395): GET /partner/bookings with filters (SRS 9.3), search, export and pages. */
export function PartnerBookings() {
  const t = useTranslations("partnerPanel.bookings");
  const tcol = useTranslations("partnerPanel.bookings.columns");
  const tst = useTranslations("status");
  const service = useServiceLabel();
  const [filters, setFilters] = useState<{ service?: string; status?: string; payment_status?: string }>({});
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const query = usePartnerQuery(["bookings", filters], (o) => api.partnerBookings(filters, o));
  const set = (k: keyof typeof filters) => (e: React.ChangeEvent<HTMLSelectElement>) => {
    setFilters((f) => ({ ...f, [k]: e.target.value || undefined }));
    setPage(1);
  };
  const q = search.trim().toLowerCase();
  const rows = (query.data ?? []).filter((r) => !q || r.reference.toLowerCase().includes(q) || r.lead_name.toLowerCase().includes(q));
  const pages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
  const current = Math.min(page, pages);
  const shown = rows.slice((current - 1) * PER_PAGE, current * PER_PAGE);
  const dirty = Boolean(q || filters.service || filters.status || filters.payment_status);
  const exportRows = () =>
    downloadCsv(rows, [tcol("reference"), tcol("client"), tcol("service"), tcol("date"), tcol("customer"), tcol("total"), tcol("status")], (r) => [
      r.reference, r.lead_name, r.product_title, r.travel_date ?? "", r.retail_total.toFixed(2), r.partner_total.toFixed(2), tst(r.payment_status ?? r.status),
    ]);

  return (
    <div className="flex flex-col gap-6">
      <PartnerPageHeader
        crumbs={[{ label: t("crumb") }]}
        title={t("title")}
        subtitle={query.data ? t("subtitleCount", { count: query.data.length }) : t("subtitle")}
        actions={
          <>
            <button type="button" onClick={exportRows} disabled={!rows.length} className={buttonClasses("outline", "md")}>
              <Download className="size-4" aria-hidden /> {t("export")}
            </button>
            <Link href="/partner/new" className={buttonClasses("partner", "md")}>{t("newBooking")}</Link>
          </>
        }
      />
      <fieldset className="grid gap-4 rounded-card border border-ink-100 bg-white p-4 shadow-card sm:grid-cols-3 lg:grid-cols-[repeat(3,minmax(0,1fr))_auto] lg:items-center">
        <legend className="sr-only">{t("filtersLabel")}</legend>
        <div className="relative sm:col-span-3 lg:col-span-4">
          <label htmlFor="f-search" className="sr-only">{t("searchLabel")}</label>
          <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-500" aria-hidden />
          <Input id="f-search" type="search" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder={t("searchPlaceholder")} className="bg-white pl-11" autoComplete="off" />
        </div>
        <div>
          <label htmlFor="f-service" className="sr-only">{t("service")}</label>
          <Select id="f-service" value={filters.service ?? ""} onChange={set("service")}>
            <option value="">{t("allServices")}</option>
            {SERVICES.map((s) => (
              <option key={s} value={s}>
                {service(s)}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <label htmlFor="f-status" className="sr-only">{t("status")}</label>
          <Select id="f-status" value={filters.status ?? ""} onChange={set("status")}>
            <option value="">{t("allStatuses")}</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {tst(s)}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <label htmlFor="f-payment" className="sr-only">{t("payment")}</label>
          <Select id="f-payment" value={filters.payment_status ?? ""} onChange={set("payment_status")}>
            <option value="">{t("allPayments")}</option>
            {PAYMENTS.map((s) => (
              <option key={s} value={s}>
                {tst(s)}
              </option>
            ))}
          </Select>
        </div>
        <button type="button" disabled={!dirty} onClick={() => { setFilters({}); setSearch(""); setPage(1); }} className={buttonClasses("ghost", "md", "justify-self-start")}>
          {t("reset")}
        </button>
      </fieldset>
      <PartnerData query={query}>
        {() =>
          rows.length ? (
            <div className="rounded-card border border-ink-100 bg-white p-3 shadow-card md:p-5">
              <PartnerBookingsTable rows={shown} showCustomer />
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-ink-700">
                <p>{t("showing", { from: (current - 1) * PER_PAGE + 1, to: (current - 1) * PER_PAGE + shown.length, total: rows.length })}</p>
                {pages > 1 && (
                  <nav aria-label={t("pagesLabel")} className="flex flex-wrap gap-1.5">
                    <button type="button" aria-label={t("prev")} disabled={current === 1} onClick={() => setPage(current - 1)} className="grid size-8 place-items-center rounded-control border border-ink-300 bg-white disabled:opacity-40">
                      <ChevronLeft className="size-4 rtl:rotate-180" aria-hidden />
                    </button>
                    {Array.from({ length: pages }, (_, i) => i + 1)
                      .filter((n) => n === 1 || n === pages || Math.abs(n - current) <= 1)
                      .map((n, i, arr) => (
                        <span key={n} className="flex gap-1.5">
                          {i > 0 && n - arr[i - 1] > 1 && <span className="grid size-8 place-items-center" aria-hidden>…</span>}
                          <button type="button" aria-current={n === current ? "page" : undefined} onClick={() => setPage(n)} className={n === current ? "grid size-8 place-items-center rounded-control bg-partner-600 font-semibold text-white" : "grid size-8 place-items-center rounded-control border border-ink-300 bg-white hover:bg-partner-100"}>
                            {n}
                          </button>
                        </span>
                      ))}
                    <button type="button" aria-label={t("next")} disabled={current === pages} onClick={() => setPage(current + 1)} className="grid size-8 place-items-center rounded-control border border-ink-300 bg-white disabled:opacity-40">
                      <ChevronRight className="size-4 rtl:rotate-180" aria-hidden />
                    </button>
                  </nav>
                )}
              </div>
            </div>
          ) : (
            <p className="rounded-card bg-white p-6 text-center text-ink-700">{t("empty")}</p>
          )
        }
      </PartnerData>
    </div>
  );
}
