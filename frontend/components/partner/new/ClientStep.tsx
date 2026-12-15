"use client";

import { CouponField, type AppliedCoupon } from "@/components/booking/CouponField";
import { Button } from "@/components/ui/Button";
import type { CouponServiceType } from "@/lib/api/types";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { PhoneField } from "@/components/ui/PhoneField";
import { useCurrency } from "@/lib/currency";
import { cn, parseISODate, round2 } from "@/lib/utils";
import { zodResolver } from "@hookform/resolvers/zod";
import { Lock } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { CountryLabel, PartnerPriceSummary } from "../shared";
import type { Configured } from "./ConfigureStep";
import { CustomersSection } from "./CustomersSection";

export interface ClientValues {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  /** Everybody on the booking; the first one is the lead client. Empty for transfers. */
  travellers: { first_name: string; last_name: string; type: "adult" | "child"; age: number | null; nationality: string; passport_number: string; phone: string; email: string }[];
  pickup_hotel: string;
  plan: "full" | "deposit";
  payment: "online" | "bank_transfer";
  voucher: "with_prices" | "without_prices";
  notes: string;
  terms: true;
  /** Applied promo code (partner bookings accept only partner-enabled codes). */
  coupon_code?: string;
}

const EMPTY = { first_name: "", last_name: "", passport_number: "", phone: "", email: "" };

function Section({ id, title, text, children }: { id: string; title: string; text?: string; children: ReactNode }) {
  return (
    <section className="rounded-card border border-ink-100 bg-white p-5 shadow-card" aria-labelledby={id}>
      <h2 id={id} className="text-h4 text-ink-900">
        {title}
      </h2>
      {text && <p className="mt-1 text-sm text-ink-500">{text}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Choice({ name, value, checked, title, text, amount, register }: { name: string; value: string; checked: boolean; title: string; text: string; amount?: string; register: object }) {
  return (
    <label className={cn("flex cursor-pointer items-start gap-3 rounded-image border p-4 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-partner-600", checked ? "border-2 border-partner-600 bg-partner-100" : "border-ink-300 bg-white")}>
      <input type="radio" name={name} value={value} className="mt-1 size-4 shrink-0 accent-partner-600" {...register} />
      <span>
        <span className="block font-semibold text-ink-900">{title}</span>
        <span className="block text-sm text-ink-700">{text}</span>
      </span>
      {amount && <span className="ms-auto shrink-0 text-lg font-bold tabular-nums text-partner-600">{amount}</span>}
    </label>
  );
}

/** Step 3 (Figma 257:36136): lead client, other travellers, payment method, client voucher, confirm. */
export function ClientStep({
  title,
  config,
  nationality,
  serviceLabel,
  isTransfer,
  hasPickup,
  initial,
  error,
  couponError,
  couponService,
  onBack,
  onSubmit,
}: {
  title: string;
  config: Configured;
  nationality: string;
  serviceLabel: string;
  isTransfer: boolean;
  /** Trips collect the clients at their hotel. */
  hasPickup: boolean;
  initial?: ClientValues | null;
  error: string | null;
  /** 422 on coupon_code from POST /partner/bookings. */
  couponError?: string | null;
  couponService: CouponServiceType;
  /** Back to the configure step, keeping what was typed. */
  onBack: (v: ClientValues) => void;
  onSubmit: (v: ClientValues) => Promise<void>;
}) {
  const t = useTranslations("partnerPanel.newBooking.client");
  const tk = useTranslations("checkout");
  const tv = useTranslations("validation");
  const { format, rest } = useCurrency();
  const formatter = useFormatter();
  const quoted = config.quote;
  const [coupon, setCoupon] = useState<AppliedCoupon | null>(null);
  const onCouponChange = useCallback((c: AppliedCoupon | null) => setCoupon(c), []);

  const schema = useMemo(
    () =>
      z.object({
        first_name: z.string().trim().min(1, tv("required")),
        last_name: z.string().trim().min(1, tv("required")),
        email: z.email(tv("email")),
        phone: z.string().trim().regex(/^\+?[0-9 ()-]{6,20}$/, tv("phone")),
        travellers: z.array(
          z.object({
            first_name: z.string().trim().min(1, tv("required")),
            last_name: z.string().trim().min(1, tv("required")),
            type: z.enum(["adult", "child"]),
            age: z.number().nullable(),
            nationality: z.string(),
            passport_number: z.string().trim().max(40),
            phone: z.string().trim().max(40),
            email: z.union([z.literal(""), z.email(tv("email"))]),
          }),
        ),
        pickup_hotel: z.string().trim().max(120),
        plan: z.enum(["full", "deposit"]),
        payment: z.enum(["online", "bank_transfer"]),
        voucher: z.enum(["with_prices", "without_prices"]),
        notes: z.string().max(2000),
        terms: z.literal(true, { error: tv("terms") }),
      }),
    [tv],
  );

  const rows: ClientValues["travellers"] = isTransfer
    ? []
    : [
        ...Array.from({ length: Math.max(1, config.adults) }, () => ({ ...EMPTY, type: "adult" as const, age: null, nationality })),
        ...config.childAges.map((age) => ({ ...EMPTY, type: "child" as const, age, nationality })),
      ];
  // Back from the configure step: customers already typed stay, matched by type and age, even when the party changed.
  const typed = [...(initial?.travellers ?? [])];
  const travellers = rows.map((row) => {
    const at = typed.findIndex((c) => c.type === row.type && c.age === row.age);
    return at >= 0 ? typed.splice(at, 1)[0] : row;
  });
  const defaults: ClientValues = initial ? { ...initial, travellers } : {
    first_name: "",
    last_name: "",
    email: "",
    phone: "",
    travellers,
    pickup_hotel: "",
    plan: "deposit",
    payment: "bank_transfer",
    voucher: "without_prices",
    notes: "",
    terms: false as unknown as true,
  };
  const form = useForm<ClientValues>({ resolver: zodResolver(schema), defaultValues: defaults, mode: "onTouched" });
  const e = form.formState.errors;
  const plan = useWatch({ control: form.control, name: "plan" });
  const payment = useWatch({ control: form.control, name: "payment" });
  const voucher = useWatch({ control: form.control, name: "voucher" });

  const total = round2(quoted.partner_total - (coupon ? Math.min(coupon.discount_eur, quoted.partner_total) : 0));
  const deposit = round2((total * quoted.deposit_percent) / 100);
  // "Pay in full": the summary shows the whole total as due now.
  const q = plan === "full" ? { ...quoted, deposit_percent: 100, deposit_amount: quoted.partner_total, balance_amount: 0, balance_due_on: null } : quoted;

  // The lead client is the first customer: what is typed above fills that row, and the row stays editable.
  const mirror = (name: "first_name" | "last_name" | "email", value: string) => {
    const first = `travellers.0.${name}` as const;
    if (!isTransfer && (form.getValues(first) ?? "") === (form.getValues(name) ?? "")) form.setValue(first, value);
  };
  const input = (name: "first_name" | "last_name" | "email" | "phone", label: string, type = "text", autoComplete?: string) => {
    const field = form.register(name);
    return (
    <Field label={label} htmlFor={`cl-${name}`} error={e[name]?.message} required>
      <Input id={`cl-${name}`} type={type} autoComplete={autoComplete} invalid={Boolean(e[name])} aria-describedby={e[name] ? `cl-${name}-error` : undefined} {...field} onChange={(ev) => { if (name !== "phone") mirror(name, ev.target.value); void field.onChange(ev); }} />
    </Field>
    );
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <form onSubmit={form.handleSubmit((v) => onSubmit({ ...v, coupon_code: coupon?.code }))} noValidate className="flex min-w-0 flex-col gap-5">
        <Section id="cl-lead" title={t("leadTitle")} text={t("leadText")}>
          <div className="grid gap-4 sm:grid-cols-2">
            {input("first_name", t("firstName"), "text", "off")}
            {input("last_name", t("lastName"), "text", "off")}
            <div className="sm:col-span-2">{input("email", t("email"), "email", "off")}</div>
            <Field label={t("phone")} htmlFor="cl-phone" error={e.phone?.message} required className="sm:col-span-2">
              <Controller
                control={form.control}
                name="phone"
                render={({ field }) => <PhoneField id="cl-phone" codeLabel={tk("phoneCode")} country={nationality} defaultValue={defaults.phone} invalid={Boolean(e.phone)} describedBy={e.phone ? "cl-phone-error" : undefined} onChange={field.onChange} onBlur={field.onBlur} />}
              />
            </Field>
            <div className="flex flex-col gap-1 sm:col-span-2">
              <span className="text-sm text-ink-700" id="cl-nat-label">
                {t("nationality")}
              </span>
              <p aria-labelledby="cl-nat-label" className="flex h-12 items-center gap-2 rounded-control border border-ink-300 bg-ink-100 px-4 text-ink-700">
                <Lock className="size-4 shrink-0" aria-hidden />
                <CountryLabel code={nationality} withGroup />
              </p>
              <p className="text-xs text-ink-500">{t("nationalityHint")}</p>
            </div>
          </div>
        </Section>

        {!isTransfer && <CustomersSection form={form} rooms={config.rooms} nationality={nationality} />}

        {hasPickup && (
          <Section id="cl-pickup" title={t("pickupTitle")}>
            <Field label={tk("pickupHotel")} htmlFor="cl-pickup-hotel" hint={tk("pickupHint")}>
              <Input id="cl-pickup-hotel" autoComplete="off" aria-describedby="cl-pickup-hotel-hint" {...form.register("pickup_hotel")} />
            </Field>
          </Section>
        )}

        {quoted.balance_amount > 0 && (
          <Section id="cl-plan" title={t("planTitle")} text={t("planText")}>
            <fieldset className="flex flex-col gap-3">
              <legend className="sr-only">{t("planTitle")}</legend>
              <Choice name="plan" value="full" checked={plan === "full"} title={t("planFull")} text={t("planFullText")} amount={format(total, { decimals: true })} register={form.register("plan")} />
              <Choice
                name="plan"
                value="deposit"
                checked={plan === "deposit"}
                title={t("planDeposit", { percent: quoted.deposit_percent })}
                text={
                  quoted.balance_due_on
                    ? t("planDepositBy", { balance: format(rest(total, deposit), { decimals: true }), date: formatter.dateTime(parseISODate(quoted.balance_due_on), { day: "numeric", month: "long", year: "numeric" }) })
                    : t("planDepositText", { balance: format(rest(total, deposit), { decimals: true }) })
                }
                amount={format(deposit, { decimals: true })}
                register={form.register("plan")}
              />
            </fieldset>
          </Section>
        )}

        <Section
          id="cl-payment"
          title={t("paymentTitle")}
          text={t("methodText")}
        >
          <fieldset className="flex flex-col gap-3">
            <legend className="sr-only">{t("paymentTitle")}</legend>
            <Choice name="payment" value="online" checked={payment === "online"} title={t("payOnline")} text={t("payOnlineText")} register={form.register("payment")} />
            <Choice name="payment" value="bank_transfer" checked={payment === "bank_transfer"} title={t("payTransfer")} text={t("payTransferText")} register={form.register("payment")} />
          </fieldset>
        </Section>

        <Section id="cl-voucher" title={t("voucherTitle")}>
          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="sr-only">{t("voucherTitle")}</legend>
            <Choice name="voucher" value="with_prices" checked={voucher === "with_prices"} title={t("voucherWith")} text={t("voucherWithText")} register={form.register("voucher")} />
            <Choice name="voucher" value="without_prices" checked={voucher === "without_prices"} title={t("voucherWithout")} text={t("voucherWithoutText")} register={form.register("voucher")} />
          </fieldset>
        </Section>

        <Section id="cl-notes" title={t("notesTitle")}>
          <p id="cl-notes-hint" className="mb-2 text-sm text-ink-500">{t("notesHint")}</p>
          <Textarea id="cl-notes-input" aria-labelledby="cl-notes" aria-describedby="cl-notes-hint" rows={3} {...form.register("notes")} />
        </Section>

        <div className="flex flex-col gap-1">
          <label className="flex items-start gap-3 text-sm text-ink-700">
            <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-partner-600" aria-invalid={Boolean(e.terms) || undefined} aria-describedby={e.terms ? "cl-terms-error" : undefined} {...form.register("terms")} />
            {t("terms")}
          </label>
          {e.terms && (
            <p id="cl-terms-error" className="text-sm text-error" role="alert">
              {e.terms.message}
            </p>
          )}
        </div>

        {error && (
          <p className="rounded-image bg-error-100 p-3 text-sm text-error" role="alert">
            {error}
          </p>
        )}

        <div className="flex items-center justify-between gap-3">
          <Button variant="ghost" onClick={() => onBack(form.getValues())}>
            {t("back")}
          </Button>
          <Button type="submit" size="lg" loading={form.formState.isSubmitting}>
            {t("confirm")}
          </Button>
        </div>
      </form>
      <div>
        <div className="xl:sticky xl:top-28">
          <PartnerPriceSummary
            title={title}
            subtitle={config.subtitle}
            quote={q}
            serviceLabel={serviceLabel}
            discount={coupon ? { code: coupon.code, amount: coupon.discount_eur } : null}
            footer={
              <CouponField
                serviceType={couponService}
                totalEur={q.partner_total}
                forPartner
                auth
                applied={coupon}
                onChange={onCouponChange}
                serverError={couponError}
              />
            }
          />
        </div>
      </div>
    </div>
  );
}
