"use client";

import { Badge } from "@/components/ui/Badge";
import { api, ApiError } from "@/lib/api/client";
import type { Locale, PartnerStatement } from "@/lib/api/types";
import { useAuth } from "@/lib/auth";
import { useCurrency } from "@/lib/currency";
import { parseISODate } from "@/lib/utils";
import { Field, Select } from "@/components/ui/Field";
import { AlertCircle, Download, Info, Loader2 } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { PartnerData } from "./PartnerStates";
import { PartnerPageHeader } from "./shared";
import { usePartnerQuery } from "./usePartnerQuery";

/** /partner/statements (Figma 255:35614): GET /partner/statements per month with retail, commission and partner totals. */
export function PartnerStatements() {
  const t = useTranslations("partnerPanel.statements");
  const format = useFormatter();
  const { format: money } = useCurrency();
  const query = usePartnerQuery(["statements"], api.partnerStatements);
  const [year, setYear] = useState("");
  const period = (start: string, fallback: string) => (start ? format.dateTime(parseISODate(start), { month: "long", year: "numeric" }) : fallback);
  const tone = { open: "info", paid: "success", overdue: "warning" } as const;

  return (
    <div className="flex flex-col gap-6">
      <PartnerPageHeader crumbs={[{ label: t("crumb") }]} title={t("title")} subtitle={t("subtitle")} />
      <PartnerData query={query}>
        {(all) => {
          if (!all.length) return <p className="rounded-card bg-white p-6 text-center text-ink-700">{t("empty")}</p>;
          const years = [...new Set(all.map((r) => periodKey(r).slice(0, 4)))].sort().reverse();
          const rows = year ? all.filter((r) => periodKey(r).startsWith(year)) : all;
          const sum = (k: "bookings_count" | "retail_total" | "commission_amount" | "partner_total" | "paid" | "balance") => rows.reduce((acc, r) => acc + r[k], 0);
          const num = "px-3 py-3 text-end whitespace-nowrap";
          return (
            <>
              <div className="flex flex-wrap gap-4">
                <Field label={t("year")} htmlFor="st-year" className="w-40">
                  <Select id="st-year" value={year} onChange={(e) => setYear(e.target.value)} className="bg-white">
                    <option value="">{t("allYears")}</option>
                    {years.map((y) => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </Select>
                </Field>
              </div>
              <ul className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
                {(
                  [
                    ["bookings", String(sum("bookings_count")), "text-ink-900"],
                    ["total", money(sum("partner_total"), { decimals: true }), "text-partner-600"],
                    ["paid", money(sum("paid"), { decimals: true }), "text-success"],
                    ["balance", money(sum("balance"), { decimals: true }), sum("balance") > 0 ? "text-warning" : "text-ink-900"],
                  ] as const
                ).map(([k, v, color]) => (
                  <li key={k} className="rounded-card border border-ink-100 bg-white p-5">
                    <p className="text-sm text-ink-700">{t(`totals.${k}`)}</p>
                    <p className={`mt-1 text-2xl font-semibold md:text-[28px] md:leading-9 ${color}`}>{v}</p>
                  </li>
                ))}
              </ul>

              <div className="hidden overflow-x-auto rounded-card border border-ink-100 bg-white md:block">
                <table className="w-full min-w-[860px] text-sm">
                  <thead>
                    <tr className="bg-ink-100 text-xs uppercase tracking-wide text-ink-500">
                      <th scope="col" className="px-4 py-3 text-start font-semibold">{t("columns.month")}</th>
                      <th scope="col" className="px-3 py-3 text-end font-semibold">{t("columns.bookings")}</th>
                      <th scope="col" className="px-3 py-3 text-end font-semibold">{t("columns.retail")}</th>
                      <th scope="col" className="px-3 py-3 text-end font-semibold">{t("columns.commission")}</th>
                      <th scope="col" className="px-3 py-3 text-end font-semibold">{t("columns.total")}</th>
                      <th scope="col" className="px-3 py-3 text-end font-semibold">{t("columns.paid")}</th>
                      <th scope="col" className="px-3 py-3 text-end font-semibold">{t("columns.balance")}</th>
                      <th scope="col" className="px-3 py-3 text-start font-semibold">{t("columns.export")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {rows.map((s) => (
                      <tr key={s.id}>
                        <th scope="row" className="px-4 py-3 text-start font-semibold whitespace-nowrap text-ink-900">
                          {period(s.period_start, s.period)}
                          {s.status !== "paid" && (
                            <Badge tone={tone[s.status]} className="ms-2 h-6 align-middle">
                              {t(`status.${s.status}`)}
                            </Badge>
                          )}
                        </th>
                        <td className={num}>{s.bookings_count}</td>
                        <td className={`${num} text-ink-500`}>{money(s.retail_total, { decimals: true })}</td>
                        <td className={`${num} text-success`}>{money(s.commission_amount, { decimals: true })}</td>
                        <td className={`${num} font-semibold text-ink-900`}>{money(s.partner_total, { decimals: true })}</td>
                        <td className={num}>{money(s.paid, { decimals: true })}</td>
                        <td className={`${num} ${s.balance > 0 ? "text-warning" : ""}`}>{money(s.balance, { decimals: true })}</td>
                        <td className="px-3 py-2">
                          <StatementDownloads statement={s} label={period(s.period_start, s.period)} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-partner-100 font-semibold text-ink-900">
                      <th scope="row" className="px-4 py-3 text-start">{t("total")}</th>
                      <td className={num}>{sum("bookings_count")}</td>
                      <td className={`${num} text-ink-500`}>{money(sum("retail_total"), { decimals: true })}</td>
                      <td className={`${num} text-success`}>{money(sum("commission_amount"), { decimals: true })}</td>
                      <td className={num}>{money(sum("partner_total"), { decimals: true })}</td>
                      <td className={num}>{money(sum("paid"), { decimals: true })}</td>
                      <td className={num}>{money(sum("balance"), { decimals: true })}</td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>

              <ul className="flex flex-col gap-3 md:hidden">
                {rows.map((s) => (
                  <li key={s.id} className="grid grid-cols-2 gap-4 rounded-card border border-ink-100 bg-white p-5">
                    <div className="col-span-2">
                      <p className="font-semibold text-ink-900">{period(s.period_start, s.period)}</p>
                      <p className="text-xs text-ink-500">{t("bookingsCount", { count: s.bookings_count })}</p>
                      <Badge tone={tone[s.status]} className="mt-1">
                        {t(`status.${s.status}`)}
                      </Badge>
                    </div>
                    <Cell label={t("columns.retail")} value={money(s.retail_total, { decimals: true })} muted />
                    <Cell label={t("columns.commission")} value={money(s.commission_amount, { decimals: true })} tone="text-success" />
                    <Cell label={t("columns.total")} value={money(s.partner_total, { decimals: true })} strong />
                    <Cell label={t("columns.paid")} value={money(s.paid, { decimals: true })} />
                    <Cell label={t("columns.balance")} value={money(s.balance, { decimals: true })} strong />
                    <div className="col-span-2">
                      <StatementDownloads statement={s} label={period(s.period_start, s.period)} />
                    </div>
                  </li>
                ))}
              </ul>
              <p className="flex items-start gap-2 rounded-card border border-ink-100 bg-white p-4 text-sm text-ink-700">
                <Info className="mt-0.5 size-4 shrink-0 text-info" aria-hidden /> {t("commissionNote")}
              </p>
              <p className="text-xs text-ink-500">{t("exportNote")}</p>
            </>
          );
        }}
      </PartnerData>
    </div>
  );
}

function Cell({ label, value, strong, muted, tone }: { label: string; value: string; strong?: boolean; muted?: boolean; tone?: string }) {
  return (
    <div>
      <p className="text-xs text-ink-500">{label}</p>
      <p className={tone ?? (strong ? "font-semibold text-ink-900" : muted ? "text-ink-500" : "text-ink-900")}>{value}</p>
    </div>
  );
}

/** "YYYY-MM" of a statement row (the export route key). */
function periodKey(s: PartnerStatement): string {
  if (/^\d{4}-\d{2}$/.test(s.period)) return s.period;
  return (s.period_start || s.period).slice(0, 7);
}

/** PDF / Excel buttons: fetch through /api/proxy (partner session cookie) -> Blob -> download, with loading and error states. */
function StatementDownloads({ statement, label }: { statement: PartnerStatement; label: string }) {
  const t = useTranslations("partnerPanel.statements");
  const locale = useLocale() as Locale;
  const { hasSession, signOut } = useAuth();
  const [busy, setBusy] = useState<"pdf" | "xlsx" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const key = periodKey(statement);

  const download = async (format: "pdf" | "xlsx") => {
    if (!hasSession || busy) return;
    setBusy(format);
    setError(null);
    try {
      const { blob, filename } = await api.partnerStatementFile(key, format, { locale });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.append(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return void signOut();
      setError(err instanceof ApiError && err.status === 404 ? t("downloadMissing") : t("downloadError"));
    } finally {
      setBusy(null);
    }
  };

  const button = (format: "pdf" | "xlsx", text: string) => (
    <button
      type="button"
      onClick={() => void download(format)}
      disabled={busy !== null}
      aria-busy={busy === format || undefined}
      aria-label={t("downloadLabel", { format: text, period: label })}
      className="inline-flex min-h-9 items-center gap-1 rounded-control px-1.5 text-sm font-semibold text-partner-600 hover:bg-partner-100 hover:underline disabled:cursor-wait disabled:opacity-60"
    >
      {busy === format ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Download className="size-4" aria-hidden />} {text}
    </button>
  );

  return (
    <div className="flex flex-col gap-1">
      <div className="flex gap-1" role="group" aria-label={t("columns.export")}>
        {button("pdf", t("pdf"))}
        {button("xlsx", t("excel"))}
      </div>
      {busy && (
        <span className="sr-only" role="status">
          {t("downloading")}
        </span>
      )}
      {error && (
        <p className="flex items-center gap-1 text-xs text-error" role="alert">
          <AlertCircle className="size-3.5 shrink-0" aria-hidden /> {error}
        </p>
      )}
    </div>
  );
}
