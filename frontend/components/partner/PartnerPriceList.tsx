"use client";

import { NationalityCombobox } from "@/components/nationality/NationalityCombobox";
import { Field, Input } from "@/components/ui/Field";
import { api } from "@/lib/api/client";
import type { PartnerPriceRow } from "@/lib/api/types";
import { useCurrency } from "@/lib/currency";
import { useNationality } from "@/lib/nationality";
import { cn } from "@/lib/utils";
import { ChevronDown, Info, Search } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useId, useState } from "react";
import { PartnerData } from "./PartnerStates";
import { CommissionPill, PartnerPageHeader, PriceBreakdown, SERVICES, useCommissionSource } from "./shared";
import { useClientNationality } from "./useClientNationality";
import { usePartnerQuery } from "./usePartnerQuery";

/** /partner/price-list (Figma 256:35682): customer and partner prices for a chosen client nationality (403 when not enabled). */
export function PartnerPriceList() {
  const t = useTranslations("partnerPanel.priceList");
  const ts = useTranslations("partnerPanel.services");
  const { data } = useNationality();
  const formatter = useFormatter();
  const range = (from: string, to: string) => {
    const [a, b] = [from, to].map((d) => new Date(`${d}T00:00:00`));
    return formatter.dateTimeRange(a, b, { day: "numeric", month: "short", year: "numeric" });
  };
  const [open, setOpen] = useState<string | null>(null);
  const [nationality, setNationality] = useClientNationality();
  const [service, setService] = useState("");
  const [q, setQ] = useState("");
  const query = usePartnerQuery(["price-list", nationality, service], (o) => api.partnerPriceList({ nationality: nationality ?? "", service: service || undefined }, o), Boolean(nationality));
  const group = data?.countries.find((c) => c.code === nationality)?.group;

  return (
    <div className="flex flex-col gap-6">
      <PartnerPageHeader crumbs={[{ label: t("crumb") }]} title={t("title")} subtitle={t("subtitle")} />
      <div className="grid grid-cols-1 gap-4 rounded-card bg-partner-100 p-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] md:items-start">
        <NationalityCombobox
          id="pl-nationality"
          label={t("nationality")}
          countries={data?.countries ?? []}
          value={nationality}
          onChange={(c) => c && setNationality(c)}
          suggestions={[nationality]}
          required
        />
        <Field label={t("search")} htmlFor="pl-search">
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-5 -translate-y-1/2 text-ink-500" aria-hidden />
            <Input id="pl-search" type="search" className="bg-white ps-10" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </Field>
        {group && (
          <div className="text-xs text-ink-700 md:pt-7">
            <p className="flex items-center gap-2">
              {t("groupLabel")} <span className="inline-flex h-6 items-center rounded-pill bg-partner-600 px-2.5 font-semibold text-white">{group.name}</span>
            </p>
            <p className="mt-1.5">{t("recalcNote")}</p>
          </div>
        )}
      </div>
      <div role="group" aria-label={t("service")} className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
        {["", ...SERVICES].map((s) => (
          <button
            key={s || "all"}
            type="button"
            aria-pressed={service === s}
            onClick={() => setService(s)}
            className={
              service === s
                ? "inline-flex h-8 shrink-0 items-center rounded-pill bg-partner-600 px-3 text-sm font-semibold text-white"
                : "inline-flex h-8 shrink-0 items-center rounded-pill border border-ink-300 bg-white px-3 text-sm font-semibold text-ink-900 hover:bg-partner-100"
            }
          >
            {s ? ts(s as "packages") : t("all")}
          </button>
        ))}
      </div>
      {!nationality ? (
        <p className="rounded-card bg-white p-6 text-center text-ink-700">{t("chooseNationality")}</p>
      ) : (
        <PartnerData query={query} forbiddenText={t("disabled")}>
          {(rows) => {
            const shown = rows.filter((r) => r.title.toLowerCase().includes(q.trim().toLowerCase()));
            if (!shown.length) return <p className="rounded-card bg-white p-6 text-center text-ink-700">{t("empty")}</p>;
            return (
              <>
              <div className="relative overflow-x-auto rounded-card border border-ink-100 bg-white">
                <table className="w-full md:min-w-[720px] text-sm">
                  <caption className="sr-only">{t("caption", { group: group?.name ?? "" })}</caption>
                  <thead>
                    <tr className="bg-ink-100 text-xs uppercase tracking-wide text-ink-500">
                      <th scope="col" className="px-2 py-3 md:px-4 text-start font-semibold">{t("columns.product")}</th>
                      <th scope="col" className="px-2 py-3 md:px-4 text-start font-semibold">{t("columns.season")}</th>
                      <th scope="col" className="hidden px-2 py-3 md:px-4 text-end font-semibold md:table-cell">{t("columns.retail")}</th>
                      <th scope="col" className="hidden px-2 py-3 md:px-4 text-start font-semibold md:table-cell">{t("columns.commission")}</th>
                      <th scope="col" className="px-2 py-3 md:px-4 text-end font-semibold">{t("columns.partner")}</th>
                      <th scope="col" className="px-2 py-3 md:px-4"><span className="sr-only">{t("details")}</span></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {shown.map((r, i) => {
                      const key = `${r.service}-${r.slug ?? r.title}-${i}`;
                      return <PriceRow key={key} row={r} open={open === key} onToggle={() => setOpen((k) => (k === key ? null : key))} range={range} />;
                    })}
                  </tbody>
                </table>
              </div>
              <p className="flex items-start gap-2 rounded-card border border-ink-100 bg-white p-4 text-sm text-ink-700">
                <Info className="mt-0.5 size-4 shrink-0 text-info" aria-hidden /> {t("formulaNote")}
              </p>
              </>
            );
          }}
        </PartnerData>
      )}
    </div>
  );
}

/** One price row; "Details" opens every price behind it (party sizes, child ages, add-ons, meal plans). */
function PriceRow({ row: r, open, onToggle, range }: { row: PartnerPriceRow; open: boolean; onToggle: () => void; range: (from: string, to: string) => string }) {
  const t = useTranslations("partnerPanel.priceList");
  const ts = useTranslations("partnerPanel.services");
  const tc = useTranslations("partnerPanel.newBooking.catalogue");
  const { format } = useCurrency();
  const source = useCommissionSource();
  const id = useId();
  const d = r.details;
  const more = d && (d.children.length || d.tiers.length || d.units.length || d.addons.length || d.meal_plans.length || d.extra_bed || d.cot);
  return (
    <>
      <tr className={cn(open && "bg-partner-100")}>
        <th scope="row" className="px-2 py-3 md:px-4 text-start">
          <span className="block font-semibold text-ink-900">{r.title}</span>
          <span className="text-xs font-normal text-ink-500">{SERVICES.includes(r.service as never) ? ts(r.service as "packages") : r.service}</span>
          {r.release_days != null && <span className="mt-1 block text-xs font-semibold text-[#7a5600]">{r.release_hours && r.release_hours % 24 ? tc("releaseHours", { count: r.release_hours }) : tc("releaseDays", { count: r.release_days })}</span>}
        </th>
        <td className="px-2 py-3 md:px-4 text-ink-700">
          {r.row_type === "season" ? (
            <>
              <span className="block font-medium text-ink-900">{r.season}</span>
              {r.starts_on && r.ends_on && <span className="text-xs text-ink-500">{range(r.starts_on, r.ends_on)}</span>}
            </>
          ) : r.row_type === "from" ? (
            t("from")
          ) : (
            t("basePrice")
          )}
        </td>
        <td className="hidden px-2 py-3 md:px-4 text-end text-ink-500 md:table-cell">{format(r.retail_price, { decimals: true })}</td>
        <td className="hidden px-2 py-3 md:px-4 md:table-cell">
          <CommissionPill percent={r.commission.percent} />
          {r.commission.percent > 0 && <span className="ms-2 text-xs text-ink-500">{source(r.commission.source)}</span>}
        </td>
        <td className="px-2 py-3 md:px-4 text-end text-base font-bold text-partner-600">
          {format(r.partner_price, { decimals: true })}
          {r.commission.percent > 0 && <s className="block text-xs font-normal text-ink-500 md:hidden">{format(r.retail_price, { decimals: true })}</s>}
        </td>
        <td className="px-2 py-3 md:px-4 text-end">
          {more ? (
            <button type="button" aria-expanded={open} aria-controls={id} onClick={onToggle} className="inline-flex h-9 items-center gap-1 rounded-control px-2 text-sm font-semibold text-partner-600 hover:bg-white">
              <span className="max-md:sr-only">{t(open ? "hide" : "details")}</span>
              <span className="sr-only">: {r.title}</span>
              <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden />
            </button>
          ) : null}
        </td>
      </tr>
      {open && d && (
        <tr id={id} className="bg-partner-100">
          <td colSpan={6} className="px-2 pb-4 md:px-4">
            <PriceBreakdown prices={d} unitLabel={r.unit_label} />
          </td>
        </tr>
      )}
    </>
  );
}
