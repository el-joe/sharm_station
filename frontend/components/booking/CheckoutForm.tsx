"use client";

import { AppImage } from "@/components/ui/AppImage";
import { useAuth } from "@/lib/auth";
import { useNationalityCode } from "@/lib/nationality";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import { Link, useRouter } from "@/i18n/navigation";
import { api, ApiError } from "@/lib/api/client";
import type { CouponServiceType, CreateBookingRequest, Locale } from "@/lib/api/types";
import { saveBooking, type CheckoutDraft } from "@/lib/checkout";
import { useCurrency } from "@/lib/currency";
import { parseISODate } from "@/lib/utils";
import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarDays, Lock, ShoppingBag } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { PhoneField } from "@/components/ui/PhoneField";
import { z } from "zod";
import { CouponField, type AppliedCoupon } from "./CouponField";
import { PriceSummary } from "./PriceSummary";

const DRAFT_KEY = "ssv_checkout_draft";

function useDraftRaw(): string | null | undefined {
  // undefined = not hydrated yet (server), null = no draft in this tab.
  return useSyncExternalStore(
    () => () => {},
    () => {
      try {
        return sessionStorage.getItem(DRAFT_KEY);
      } catch {
        return null;
      }
    },
    () => undefined,
  );
}

/** Coupon rules use the backend service types. */
function couponService(draft: CheckoutDraft): CouponServiceType {
  if (draft.service_type === "room") return "accommodation";
  if (draft.product.href.includes("/packages/")) return "package";
  if (draft.product.href.includes("/nile/")) return "nile_trip";
  return "trip";
}

const COUNTRIES = ["IT", "GB", "DE", "FR", "ES", "US", "EG", "CH", "NL", "OTHER"] as const;

/** Checkout step 1: traveller and contact details (RHF + Zod) -> POST /bookings. */
export function CheckoutForm() {
  const raw = useDraftRaw();
  const draft = useMemo<CheckoutDraft | null>(() => {
    if (!raw) return null;
    try {
      return JSON.parse(raw) as CheckoutDraft;
    } catch {
      return null;
    }
  }, [raw]);
  const t = useTranslations("checkout");

  if (raw === undefined) return <div className="h-[600px] animate-pulse rounded-card bg-ink-100" aria-hidden />;
  if (!draft) {
    return (
      <div className="flex flex-col items-center rounded-card border border-dashed border-ink-300 px-6 py-16 text-center">
        <ShoppingBag className="size-10 text-ink-500" aria-hidden />
        <h2 className="mt-4 text-xl font-semibold text-ink-900">{t("emptyTitle")}</h2>
        <p className="mt-1 text-ink-700">{t("emptyText")}</p>
        <Link href="/trips" className={buttonClasses("cta", "md", "mt-6")}>{t("browse")}</Link>
      </div>
    );
  }
  return <CheckoutWithDraft draft={draft} />;
}

function CheckoutWithDraft({ draft }: { draft: CheckoutDraft }) {
  const t = useTranslations("checkout");
  const tb = useTranslations("booking");
  const tv = useTranslations("validation");
  const format = useFormatter();
  const locale = useLocale() as Locale;
  const { currency } = useCurrency();
  const { hasSession } = useAuth();
  const nationality = useNationalityCode();
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [coupon, setCoupon] = useState<AppliedCoupon | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const onCouponChange = useCallback((c: AppliedCoupon | null) => {
    setCoupon(c);
    setCouponError(null);
  }, []);

  const schema = useMemo(
    () =>
      z.object({
        first_name: z.string().trim().min(2, tv("min", { count: 2 })),
        last_name: z.string().trim().min(2, tv("min", { count: 2 })),
        email: z.email(tv("email")),
        phone: z
          .string()
          .trim()
          .regex(/^\+?[0-9\s().-]{7,20}$/, tv("phone")),
        country: z.string().min(1, tv("required")),
        pickup_hotel: z.string().trim().max(120).optional(),
        notes: z.string().max(1000).optional(),
        travellers: z.array(
          z.object({
            first_name: z.string().trim().min(1, tv("required")),
            last_name: z.string().trim().min(1, tv("required")),
            type: z.enum(["adult", "child"]),
            age: z.number().nullable().optional(),
          }),
        ),
        terms: z.literal(true, { error: tv("terms") }),
      }),
    [tv],
  );
  type FormValues = z.infer<typeof schema>;

  const defaultTravellers = [
    ...Array.from({ length: Math.max(0, draft.adults - 1) }, () => ({ first_name: "", last_name: "", type: "adult" as const, age: null })),
    ...Array.from({ length: draft.children }, (_, i) => ({ first_name: "", last_name: "", type: "child" as const, age: draft.child_ages[i] ?? null })),
  ];

  const { register, control, handleSubmit, formState } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { first_name: "", last_name: "", email: "", phone: "", country: "", pickup_hotel: "", notes: "", travellers: defaultTravellers, terms: false as unknown as true },
    mode: "onTouched",
  });
  const { fields } = useFieldArray({ control, name: "travellers" });
  const e = formState.errors;
  const leadEmail = useWatch({ control, name: "email" });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    setCouponError(null);
    if (!nationality) {
      setServerError(t("nationalityMissing"));
      return;
    }
    const lead = { name: `${values.first_name} ${values.last_name}`.trim(), email: values.email, phone: values.phone, country: values.country };
    const body: CreateBookingRequest = {
      service_type: draft.service_type,
      product_slug: draft.product.slug,
      product_type: draft.product.href.includes("/packages/") ? "package" : undefined,
      room_id: draft.product.room_id,
      booking_type: draft.booking_type,
      travel_date: draft.travel_date,
      check_in: draft.check_in,
      check_out: draft.check_out,
      adults: draft.adults,
      children: draft.children,
      child_ages: draft.child_ages,
      units: draft.units.map(({ unit_option_id, quantity }) => ({ unit_option_id, quantity })),
      addons: draft.addons.map(({ addon_id, quantity }) => ({ addon_id, quantity })),
      lead,
      travellers: [{ first_name: values.first_name, last_name: values.last_name, type: "adult" }, ...values.travellers],
      notes: values.notes || undefined,
      pickup_hotel: values.pickup_hotel || undefined,
      locale,
      currency,
      nationality_code: nationality,
      coupon_code: coupon?.code,
      rooms: draft.rooms?.map(({ room_id, adults, children_ages, extra_beds, cots, meal_plan_id }) => ({ room_id, adults, children_ages, extra_beds, cots, ...(meal_plan_id ? { meal_plan_id } : {}) })),
      extra_beds: draft.extra_beds || undefined,
      cots: draft.cots || undefined,
      meal_plan_id: draft.meal_plan_id ?? undefined,
      room_options: draft.room_options?.map(({ room_option_id, adults, children_ages }) => ({ room_option_id, adults, children_ages })),
    };
    try {
      // Signed-in customers go through /api/proxy (session cookie) so the booking is linked to their account (My bookings).
      const res = await api.createBooking(body, { locale, currency, auth: hasSession });
      saveBooking({ ...res, draft, lead });
      router.push(`/booking/${res.reference}`);
    } catch (err) {
      if (err instanceof ApiError && err.isValidation) {
        const { coupon_code: couponErrors, ...rest } = err.errors;
        if (couponErrors?.length) setCouponError(couponErrors[0]);
        const other = Object.values(rest).flat().join(" ");
        setServerError(other || (couponErrors?.length ? t("couponRejected") : err.message));
      } else setServerError(t("genericError"));
    }
  });

  const dateLabel = draft.travel_date
    ? format.dateTime(parseISODate(draft.travel_date), { weekday: "short", day: "numeric", month: "short", year: "numeric" })
    : draft.check_in && draft.check_out
      ? `${format.dateTime(parseISODate(draft.check_in), { day: "numeric", month: "short" })} – ${format.dateTime(parseISODate(draft.check_out), { day: "numeric", month: "short", year: "numeric" })}`
      : "";

  const panel = "rounded-card border border-ink-300 bg-white p-5 md:p-6";
  const panelTitle = "font-display text-[28px] font-semibold leading-9 text-ink-900";
  const meta = [dateLabel, draft.booking_type ? t(`type.${draft.booking_type}`) : null, t("party", { adults: draft.adults, children: draft.children }), draft.product.subtitle].filter(Boolean).join(" · ");

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_384px]">
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6" aria-describedby={serverError ? "checkout-error" : undefined}>
        {!hasSession && (
          <div className="rounded-image bg-primary-100 p-4">
            <p className="font-semibold text-ink-900">
              {t.rich("signInTitle", { link: (c) => <Link href={{ pathname: "/sign-in", query: { returnTo: "/checkout" } }} className="underline underline-offset-2">{c}</Link> })}
            </p>
            <p className="mt-1 text-sm text-ink-700">{t("signInText")}</p>
          </div>
        )}
        <fieldset className={panel}>
          <legend className="sr-only">{t("leadTitle")}</legend>
          <h2 className={panelTitle} aria-hidden>{t("leadTitle")}</h2>
          <p className="mt-1 text-sm text-ink-700">{t("leadText")}</p>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <Field label={t("firstName")} htmlFor="first_name" error={e.first_name?.message} required>
              <Input id="first_name" autoComplete="given-name" invalid={Boolean(e.first_name)} aria-describedby={e.first_name ? "first_name-error" : undefined} {...register("first_name")} />
            </Field>
            <Field label={t("lastName")} htmlFor="last_name" error={e.last_name?.message} required>
              <Input id="last_name" autoComplete="family-name" invalid={Boolean(e.last_name)} aria-describedby={e.last_name ? "last_name-error" : undefined} {...register("last_name")} />
            </Field>
            <Field label={t("email")} htmlFor="email" error={e.email?.message} required hint={t("emailHint")} className="md:col-span-2">
              <Input id="email" type="email" autoComplete="email" invalid={Boolean(e.email)} aria-describedby={e.email ? "email-error" : "email-hint"} {...register("email")} />
            </Field>
            <Field label={t("phone")} htmlFor="phone" error={e.phone?.message} required hint={t("phoneHint")} className="md:col-span-2">
              <Controller
                control={control}
                name="phone"
                render={({ field }) => (
                  <PhoneField id="phone" codeLabel={t("phoneCode")} invalid={Boolean(e.phone)} describedBy={e.phone ? "phone-error" : "phone-hint"} onChange={field.onChange} onBlur={field.onBlur} />
                )}
              />
            </Field>
            <Field label={t("country")} htmlFor="country" error={e.country?.message} required>
              <Select id="country" autoComplete="country" invalid={Boolean(e.country)} {...register("country")}>
                <option value="">{t("selectCountry")}</option>
                {COUNTRIES.map((c) => (
                  <option key={c} value={c}>{t(`countries.${c}`)}</option>
                ))}
              </Select>
            </Field>
          </div>
        </fieldset>

        {fields.length > 0 && (
          <fieldset className={panel}>
            <legend className="sr-only">{t("travellersTitle")}</legend>
            <h2 className={panelTitle} aria-hidden>{t("travellersTitle")}</h2>
            <p className="mt-1 text-sm text-ink-700">{t("travellersText")}</p>
            <ol className="mt-5 flex flex-col gap-5">
              {fields.map((f, i) => (
                <li key={f.id} className="grid gap-4 md:grid-cols-2">
                  <p className="font-semibold text-ink-900 md:col-span-2">
                    {f.type === "adult" ? t("adultN", { n: i + 2 }) : t("childN", { n: i + 2, age: f.age ?? "?" })}
                  </p>
                  <Field label={t("firstName")} htmlFor={`t-${i}-first`} error={e.travellers?.[i]?.first_name?.message} required>
                    <Input id={`t-${i}-first`} invalid={Boolean(e.travellers?.[i]?.first_name)} {...register(`travellers.${i}.first_name`)} />
                  </Field>
                  <Field label={t("lastName")} htmlFor={`t-${i}-last`} error={e.travellers?.[i]?.last_name?.message} required>
                    <Input id={`t-${i}-last`} invalid={Boolean(e.travellers?.[i]?.last_name)} {...register(`travellers.${i}.last_name`)} />
                  </Field>
                </li>
              ))}
            </ol>
            <p className="mt-4 text-sm text-ink-700">{t("namesNote")}</p>
          </fieldset>
        )}

        <fieldset className={panel}>
          <legend className="sr-only">{t("notesTitle")}</legend>
          <h2 className={panelTitle} aria-hidden>{draft.service_type === "trip" ? t("requestsTitle") : t("requestsTitleStay")}</h2>
          <div className="mt-5 flex flex-col gap-4">
            {draft.service_type === "trip" && (
              <Field label={t("pickupHotel")} htmlFor="pickup_hotel" hint={t("pickupHint")}>
                <Input id="pickup_hotel" aria-describedby="pickup_hotel-hint" {...register("pickup_hotel")} />
              </Field>
            )}
            <Field label={t("notes")} htmlFor="notes" hint={t("notesHint")}>
              <Textarea id="notes" aria-describedby="notes-hint" {...register("notes")} />
            </Field>
          </div>
          <p className="mt-4 text-sm text-ink-700">{t("requestsNote")}</p>
        </fieldset>

        <section aria-labelledby="review-title" className={panel}>
          <h2 id="review-title" className={panelTitle}>{t("reviewTitle")}</h2>
          <div className="mt-5">
            <label className="flex items-start gap-3 text-ink-900">
              <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-primary-700" aria-invalid={Boolean(e.terms) || undefined} aria-describedby={e.terms ? "terms-error" : undefined} {...register("terms")} />
              <span>
                {t.rich("terms", {
                  terms: (c) => <Link href="/booking-terms" target="_blank" className="font-medium text-primary-700 underline">{c}</Link>,
                  privacy: (c) => <Link href="/privacy" target="_blank" className="font-medium text-primary-700 underline">{c}</Link>,
                })}
              </span>
            </label>
            {e.terms && <p id="terms-error" className="mt-1 text-sm text-error" role="alert">{e.terms.message}</p>}
          </div>
          <p className="mt-4 text-sm text-ink-700">{t("privacyNote")}</p>

          {serverError && (
            <p id="checkout-error" className="mt-4 rounded-image bg-error-100 p-4 text-error" role="alert">{serverError}</p>
          )}

          <div className="mt-5 flex flex-col items-stretch gap-3 md:flex-row-reverse md:items-center md:justify-end md:gap-6">
            <Button type="submit" size="lg" loading={formState.isSubmitting} icon={<Lock className="size-4" aria-hidden />}>
              {t("continue")}
            </Button>
            <Link href={draft.product.href} className="text-center font-semibold text-primary-700 hover:underline">{t("back")}</Link>
          </div>
        </section>
      </form>

      <aside className="flex flex-col gap-4 lg:sticky lg:top-36 lg:self-start" aria-label={t("summaryTitle")}>
        <span className="relative block h-[164px] overflow-hidden rounded-card bg-ink-100">
          <AppImage src={draft.product.image} alt="" fill sizes="(min-width: 1024px) 384px, 100vw" className="object-cover" />
        </span>
        <div>
          <h2 className="text-xl font-semibold text-ink-900">{draft.product.title}</h2>
          <p className="mt-2 flex items-center gap-2 text-sm text-ink-700"><CalendarDays className="size-4 shrink-0" aria-hidden /><span>{meta}</span></p>
          {draft.season_note && <p className="mt-1 text-xs font-medium text-ink-900">{t("season", { season: draft.season_note })}</p>}
        </div>
        <div className="flex flex-col gap-5 rounded-card border border-ink-100 bg-white p-5 shadow-card md:p-6">
          {draft.rooms && draft.rooms.length > 0 && <DraftRooms rooms={draft.rooms} />}
          {draft.room_options && draft.room_options.length > 0 && <DraftRooms rooms={draft.room_options} />}
          <PriceSummary quote={draft.quote} discount={coupon ? { code: coupon.code, amount: coupon.discount_eur } : null} />
          <CouponField
            serviceType={couponService(draft)}
            totalEur={draft.quote.total}
            email={leadEmail}
            auth={hasSession}
            applied={coupon}
            onChange={onCouponChange}
            serverError={couponError}
          />
          <p className="inline-flex items-center justify-center gap-1.5 text-xs text-ink-700"><Lock className="size-3.5" aria-hidden />{tb("secure")}</p>
        </div>
        <p className="text-sm text-ink-700">{t("currencyNote")}</p>
      </aside>
    </div>
  );
}

/** Per-room party of a multi-room stay or of the optional trip rooms (checkout summary). */
function DraftRooms({ rooms }: { rooms: { name: string; number?: string | null; adults: number; children_ages: number[]; extra_beds?: number; cots?: number }[] }) {
  const t = useTranslations("bookingRooms");
  return (
    <section aria-label={t("title")}>
      <h3 className="text-sm font-semibold text-ink-900">{t("title")}</h3>
      <ol className="mt-2 flex flex-col gap-1.5 text-sm text-ink-700">
        {rooms.map((r, i) => (
          <li key={i} className="flex flex-wrap justify-between gap-x-3">
            <span className="font-medium text-ink-900">{t("room", { n: i + 1, name: [r.name, r.number].filter(Boolean).join(" ") })}</span>
            <span>
              {t("guests", { adults: r.adults, children: r.children_ages.length })}
              {(r.extra_beds || r.cots) ? ` · ${t("extras", { beds: r.extra_beds ?? 0, cots: r.cots ?? 0 }).replace(/^ · /, "")}` : ""}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
