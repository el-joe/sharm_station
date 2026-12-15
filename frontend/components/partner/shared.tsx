"use client";

import { Flag } from "@/components/nationality/NationalityCombobox";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import type { CatalogueService, CommissionSource, PartnerChildPrice, PartnerPricePair, PartnerPrices, PartnerQuote } from "@/lib/api/types";
import { useCurrency } from "@/lib/currency";
import { useNationality } from "@/lib/nationality";
import { cn, parseISODate } from "@/lib/utils";
import { Check, Info, Loader2 } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import type { ReactNode } from "react";

export const SERVICES: CatalogueService[] = ["accommodation", "single_day_trips", "multi_day_trips", "nile_trips", "packages", "transfers"];

/** Breadcrumbs + title + subtitle + optional actions, as on every partner page. */
export function PartnerPageHeader({ crumbs, title, subtitle, actions }: { crumbs?: { label: string; href?: string }[]; title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  const t = useTranslations("partnerPanel");
  const tc = useTranslations("common");
  return (
    <div className="flex flex-col gap-3">
      <Breadcrumbs className="text-[13px] text-ink-700" separator="slash" label={tc("breadcrumbs")} items={[{ label: t("crumb"), href: "/partner" }, ...(crumbs ?? [])]} />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 flex-1 basis-80">
          <h1 className="text-h2 text-ink-900" tabIndex={-1}>
            {title}
          </h1>
          {subtitle && <p className="mt-1 text-ink-700">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
      </div>
    </div>
  );
}

export function useCommissionSource() {
  const t = useTranslations("partnerPanel.commission");
  return (source: CommissionSource | null | undefined) => (source === "partner_override" ? t("yourRate") : source === "global_setting" ? t("standardRate") : t("none"));
}

/** "15% commission" pill (or "No commission" for accommodation). */
export function CommissionPill({ percent, className }: { percent: number; className?: string }) {
  const t = useTranslations("partnerPanel.commission");
  return (
    <span className={cn("inline-flex min-h-6 items-center rounded-pill px-2.5 text-xs font-semibold whitespace-nowrap", percent > 0 ? "bg-partner-100 text-partner-600" : "bg-ink-100 text-ink-700", className)}>
      {percent > 0 ? t("pill", { percent }) : t("none")}
    </span>
  );
}

const CHIP_TONES = {
  neutral: "bg-ink-100 text-ink-700",
  feature: "bg-brand-100 text-brand-700",
  success: "bg-success-100 text-success",
  warning: "bg-warning-100 text-[#7a5600]",
  error: "bg-error-100 text-error",
  partner: "bg-partner-100 text-partner-600",
} as const;

/** Small labelled fact with an icon (Penpot "Partner panel — trips & stays v1"). */
export function Chip({ icon, tone = "neutral", children }: { icon?: ReactNode; tone?: keyof typeof CHIP_TONES; children: ReactNode }) {
  return (
    <span className={cn("inline-flex min-h-6 items-center gap-1.5 rounded-pill px-2.5 py-0.5 text-xs font-semibold [&_svg]:size-3.5 [&_svg]:shrink-0", CHIP_TONES[tone])}>
      {icon}
      {children}
    </span>
  );
}

/** "Ages 4–11", "2nd child, ages 2–6" or "Child". */
export function useChildLabel() {
  const t = useTranslations("partnerPanel.prices");
  return (c: Pick<PartnerChildPrice, "min_age" | "max_age" | "position">) =>
    c.min_age == null || c.max_age == null ? t("child") : c.position ? t("childNth", { n: c.position, from: c.min_age, to: c.max_age }) : t("childAges", { from: c.min_age, to: c.max_age });
}

/** Customer price struck (when it differs) and partner price; free when both are zero. */
export function PricePair({ price }: { price: PartnerPricePair }) {
  const t = useTranslations("partnerPanel.prices");
  const { format } = useCurrency();
  if (price.customer === 0) return <span className="font-bold text-success">{t("free")}</span>;
  return (
    <span className="inline-flex items-baseline gap-1.5 whitespace-nowrap tabular-nums">
      {price.customer !== price.partner && (
        <s className="text-xs text-ink-500">{format(price.customer, { decimals: true })}</s>
      )}
      <span className="font-bold text-partner-600">{format(price.partner, { decimals: true })}</span>
    </span>
  );
}

/** Every price of a product: party sizes, children by age, units, add-ons, meal plans, extra beds (price list, booking form). */
export function PriceBreakdown({ prices, unitLabel, skipAddons, className }: { prices: PartnerPrices; unitLabel?: string | null; skipAddons?: boolean; className?: string }) {
  const t = useTranslations("partnerPanel.prices");
  const tb = useTranslations("booking");
  const childLabel = useChildLabel();
  const people = (a: number, b: number | null) => (b == null ? t("peopleFrom", { from: a }) : a === b ? t("people", { count: a }) : t("peopleRange", { from: a, to: b }));
  const groups: { title: string; rows: { label: ReactNode; price: PartnerPricePair; note?: string }[] }[] = [
    { title: t("perPerson"), rows: [...(prices.adult ? [{ label: tb("adults"), price: prices.adult }] : []), ...prices.children.map((c) => ({ label: childLabel(c), price: c }))] },
    { title: t("privateTiers"), rows: prices.tiers.map((p) => ({ label: people(p.min_people, p.max_people), price: p })) },
    { title: unitLabel ? tb("perUnit", { unit: unitLabel }) : t("units"), rows: prices.units.map((u) => ({ label: u.name, price: u })) },
    {
      title: t("addons"),
      rows: skipAddons ? [] : prices.addons.flatMap((a) => [{ label: a.name, price: a as PartnerPricePair, note: tb(`basis.${a.pricing_basis}`) }, ...(a.child && a.child_max_age != null ? [{ label: t("addonChild", { name: a.name, age: a.child_max_age }), price: a.child }] : [])]),
    },
    {
      title: t("mealPlans"),
      rows: prices.meal_plans.flatMap((m) =>
        m.included ? [{ label: m.name, price: m.adult, note: t("included") }] : [{ label: t("mealAdult", { name: m.name }), price: m.adult }, ...(m.child.customer > 0 ? [{ label: t("mealChild", { name: m.name }), price: m.child }] : [])],
      ),
    },
    { title: t("extras"), rows: [...(prices.extra_bed ? [{ label: t("extraBed"), price: prices.extra_bed }] : []), ...(prices.cot ? [{ label: t("cot"), price: prices.cot }] : [])] },
  ].filter((g) => g.rows.length > 0);
  if (!groups.length) return null;
  return (
    <div className={cn("grid gap-3 sm:grid-cols-[repeat(auto-fit,minmax(250px,1fr))]", className)} data-testid="price-breakdown">
      {groups.map((g) => (
        <section key={g.title} className="rounded-image border border-ink-100 bg-white p-3.5" aria-label={g.title}>
          <h4 className="text-sm font-bold text-ink-900">{g.title}</h4>
          <dl className="mt-2 flex flex-col gap-1.5 text-sm">
            {g.rows.map((r, i) => (
              <div key={i} className="flex items-baseline justify-between gap-3">
                <dt className="text-ink-700">
                  {r.label}
                  {r.note && r.note !== t("included") && <span className="block text-xs text-ink-500">{r.note}</span>}
                </dt>
                <dd>{r.note === t("included") ? <span className="font-semibold text-success">{t("included")}</span> : <PricePair price={r.price} />}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}

/** Country flag + name (+ group) for a nationality code. */
export function CountryLabel({ code, withGroup = false, className }: { code: string | null | undefined; withGroup?: boolean; className?: string }) {
  const { data } = useNationality();
  const country = data?.countries.find((c) => c.code === code);
  if (!code) return <span className={className}>–</span>;
  return (
    <span className={cn("inline-flex items-center gap-1.5", className)}>
      <Flag code={code} />
      <span>
        {country?.name ?? code}
        {withGroup && country ? ` · ${country.group.name}` : ""}
      </span>
    </span>
  );
}

/** New booking steps (Figma 257:35545): 1 Choose service, 2 Configure, 3 Client & payment, 4 Confirmation. */
export function BookingStepper({ step }: { step: 1 | 2 | 3 | 4 }) {
  const t = useTranslations("partnerPanel.newBooking.steps");
  const steps = [t("service"), t("configure"), t("client"), t("confirmation")];
  return (
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-2 text-sm" aria-label={t("label")}>
      {steps.map((label, i) => {
        const n = i + 1;
        const done = n < step;
        const current = n === step;
        return (
          <li key={label} className="flex items-center gap-2" aria-current={current ? "step" : undefined}>
            <span
              className={cn(
                "grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold",
                done ? "bg-success text-white" : current ? "bg-partner-600 text-white" : "border border-ink-300 text-ink-500",
              )}
            >
              {done ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : n}
            </span>
            <span className={cn(current ? "font-semibold text-ink-900" : "text-ink-700", !current && "max-sm:sr-only")}>{label}</span>
            {done && <span className="sr-only">{t("done")}</span>}
            {n < steps.length && <span className={cn("h-px w-6 sm:w-10", done ? "bg-success" : "bg-ink-300")} aria-hidden />}
          </li>
        );
      })}
    </ol>
  );
}

/** Live partner price summary (Figma "Price summary"): customer lines, customer price struck, commission, partner price, deposit, balance. */
export function PartnerPriceSummary({
  title,
  subtitle,
  quote,
  loading,
  errors,
  serviceLabel,
  footer,
  discount,
}: {
  title: string;
  subtitle?: string;
  quote?: PartnerQuote | null;
  loading?: boolean;
  errors?: string[];
  serviceLabel?: string;
  footer?: ReactNode;
  /** Promo code preview; the server applies it again when the booking is created. */
  discount?: { code: string; amount: number } | null;
}) {
  const t = useTranslations("partnerPanel.summary");
  const { format, rest } = useCurrency();
  const formatter = useFormatter();
  const source = useCommissionSource();
  const off = quote && discount ? Math.min(discount.amount, quote.partner_total) : 0;
  const partnerTotal = quote ? Math.round((quote.partner_total - off) * 100) / 100 : 0;
  const deposit = quote ? (off > 0 ? Math.round(partnerTotal * quote.deposit_percent) / 100 : quote.deposit_amount) : 0;
  const balance = quote ? rest(partnerTotal, deposit) : 0;
  return (
    <section className="rounded-card border border-ink-100 bg-white p-5 shadow-card" aria-labelledby="partner-summary-title" aria-busy={loading || undefined}>
      <div className="flex items-center justify-between gap-2">
        <h2 id="partner-summary-title" className="text-h4 text-ink-900">
          {t("title")}
        </h2>
        {loading && <Loader2 className="size-5 animate-spin text-partner-600" aria-label={t("updating")} />}
      </div>
      <div className="mt-3 border-b border-ink-100 pb-3">
        <p className="font-semibold text-ink-900">{title}</p>
        {subtitle && <p className="text-xs text-ink-500">{subtitle}</p>}
      </div>
      {errors && errors.length > 0 && (
        <ul className="mt-3 flex flex-col gap-1 rounded-image bg-warning-100 p-3 text-sm text-ink-900" role="alert">
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
      {quote ? (
        <div aria-live="polite">
          <QuoteLines quote={quote} />
          <dl className="mt-3 flex flex-col gap-2 border-b border-ink-100 pb-3 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-ink-700">{t("customerPrice")}</dt>
              <dd className="text-ink-500">
                <s>{format(quote.retail_total, { decimals: true })}</s>
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-ink-700">
                {quote.commission_percent > 0 ? t("commission", { percent: quote.commission_percent }) : t("noCommission")}
                <span className="block text-xs text-ink-500">{[serviceLabel, source(quote.commission_source)].filter(Boolean).join(" · ")}</span>
              </dt>
              <dd className="font-semibold whitespace-nowrap text-success">{quote.commission_amount > 0 ? `− ${format(quote.commission_amount, { decimals: true })}` : format(0)}</dd>
            </div>
            {off > 0 && discount && (
              <div className="flex justify-between gap-3">
                <dt className="text-ink-700">{t("discount", { code: discount.code })}</dt>
                <dd className="font-semibold text-success">− {format(off, { decimals: true })}</dd>
              </div>
            )}
            <div className="flex items-center justify-between gap-3 pt-1">
              <dt className="font-semibold text-ink-900">{t("partnerPrice")}</dt>
              <dd className="text-[28px] font-bold leading-9 text-partner-600">{format(partnerTotal, { decimals: true })}</dd>
            </div>
          </dl>
          <dl className="mt-3 flex flex-col gap-2 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-ink-900">{quote.deposit_percent >= 100 ? t("payNow") : t("deposit", { percent: quote.deposit_percent })}</dt>
              <dd className="font-semibold text-ink-900">{format(deposit, { decimals: true })}</dd>
            </div>
            {quote.deposit_percent < 100 && <div className="flex justify-between gap-3">
              <dt className="text-ink-500">{quote.balance_due_on ? t("balanceBy", { date: formatter.dateTime(parseISODate(quote.balance_due_on), { day: "numeric", month: "short", year: "numeric" }) }) : t("balance")}</dt>
              <dd className="font-semibold text-ink-900">{format(balance, { decimals: true })}</dd>
            </div>}
          </dl>
          <p className="mt-3 flex items-start gap-2 rounded-image bg-sand-50 p-3 text-xs text-ink-700">
            <Flag code={quote.nationality.code} />
            <span>
              {t("nationalityNote", { group: quote.nationality.group?.name ?? "–" })}
              {quote.season_name ? ` ${t("season", { season: quote.season_name })}` : ` ${t("noSeason")}`}
            </span>
          </p>
        </div>
      ) : (
        !loading && (
          <p className="mt-3 flex items-start gap-2 text-sm text-ink-700">
            <Info className="mt-0.5 size-4 shrink-0 text-partner-600" aria-hidden /> {t("empty")}
          </p>
        )
      )}
      {footer && <div className="mt-4">{footer}</div>}
    </section>
  );
}

/**
 * Partner quote lines. Multi-room stays are grouped per room (line.room_index, never the label) with the room's
 * guests, extras and partner total, so the partner sees one block per room.
 */
function QuoteLines({ quote }: { quote: PartnerQuote }) {
  const t = useTranslations("partnerPanel.summary");
  const tr = useTranslations("bookingRooms");
  const { format } = useCurrency();
  const line = (l: PartnerQuote["lines"][number], i: number) => (
    <li key={`${l.label}-${i}`} className="flex justify-between gap-3">
      <span className="text-ink-700">
        {l.label} × {l.quantity} · {format(l.unit_price, { decimals: true })}
      </span>
      <span className="shrink-0 text-end">
        <span className="block font-semibold text-ink-900">{format(l.total, { decimals: true })}</span>
        {l.partner_total !== l.total && <span className="block text-xs font-semibold text-partner-600">{t("partnerLine", { amount: format(l.partner_total, { decimals: true }) })}</span>}
      </span>
    </li>
  );
  const rooms = quote.rooms ?? [];
  if (rooms.length < 2 || !quote.lines.some((l) => l.room_index != null)) {
    return <ul className="mt-3 flex flex-col gap-2 border-b border-ink-100 pb-3 text-sm">{quote.lines.map(line)}</ul>;
  }
  const rest = quote.lines.filter((l) => l.room_index == null || !rooms.some((r) => r.index === l.room_index));
  return (
    <div className="mt-3 flex flex-col gap-3 border-b border-ink-100 pb-3 text-sm">
      {rooms.map((r) => {
        const own = quote.lines.filter((l) => l.room_index === r.index);
        const partner = Math.round(own.reduce((sum, l) => sum + l.partner_total, 0) * 100) / 100;
        const name = [r.name, r.number].filter(Boolean).join(" ");
        const extras = r.extra_beds || r.cots ? tr("extras", { beds: r.extra_beds, cots: r.cots }).replace(/^ · /, "") : "";
        return (
          <section key={r.index} aria-label={tr("room", { n: r.index + 1, name })} className="rounded-image border border-ink-100 p-3" data-testid="partner-quote-room">
            <h3 className="flex justify-between gap-3 font-semibold text-ink-900">
              <span>{tr("room", { n: r.index + 1, name })}</span>
              <span className="shrink-0 tabular-nums">{format(partner, { decimals: true })}</span>
            </h3>
            <p className="text-xs text-ink-500">{[tr("guests", { adults: r.adults, children: r.children_ages.length }), r.meal_plan?.name, extras || null].filter(Boolean).join(" · ")}</p>
            {partner !== Math.round(own.reduce((sum, l) => sum + l.total, 0) * 100) / 100 && (
              <p className="text-xs text-ink-500">{t("customerPrice")} {format(own.reduce((sum, l) => sum + l.total, 0), { decimals: true })}</p>
            )}
            <ul className="mt-2 flex flex-col gap-1.5">{own.map(line)}</ul>
          </section>
        );
      })}
      {rest.length > 0 && <ul className="flex flex-col gap-2">{rest.map(line)}</ul>}
    </div>
  );
}
