"use client";

import { mergeStayRooms } from "@/components/accommodation/property";
import { AddonOptionCard } from "@/components/booking/AddonOptionCard";
import { ChildBirthDateField } from "@/components/booking/ChildBirthDateField";
import { MultiRoomPlanner } from "@/components/accommodation/MultiRoomPlanner";
import { splitRoomErrors, useMultiRoomStay, useRoomCombinations } from "@/components/accommodation/useMultiRoomStay";
import { RoomOptionsPicker, roomOptionsPayload, type PickedRoomOption } from "@/components/booking/RoomOptionsPicker";
import { SeatsCheck } from "@/components/booking/SeatsCheck";
import { StageHotelsPicker, stageHotelsPayload, StageHotelsProvider, useStageHotels, type StageHotelPicks } from "@/components/booking/StageHotels";
import { UnitOptionCard } from "@/components/booking/UnitOptionCard";
import { NationalityCombobox } from "@/components/nationality/NationalityCombobox";
import { AppImage } from "@/components/ui/AppImage";
import { Button } from "@/components/ui/Button";
import { StayDatesField } from "@/components/accommodation/StayFields";
import { Field, Input } from "@/components/ui/Field";
import { QuantityStepper } from "@/components/ui/QuantityStepper";
import { api, ApiError } from "@/lib/api/client";
import type { BookingType, Locale, PartnerCatalogueItem, PartnerQuote, PartnerQuoteRequest, TripDetail } from "@/lib/api/types";
import { useAuth } from "@/lib/auth";
import { useCurrency } from "@/lib/currency";
import { useDebounced, useToday } from "@/lib/hooks";
import { useNationality } from "@/lib/nationality";
import { firstAvailableDate, isDateAvailable, seasonForDate, validateParty } from "@/lib/pricing";
import { addDays, cn, nightsBetween, parseISODate, round2, toISODate } from "@/lib/utils";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { PartnerPriceSummary, PriceBreakdown, PricePair, useChildLabel } from "../shared";
import { StayDetails, TripDetails } from "./ProductDetails";
import { RoomsPicker } from "./RoomsPicker";
import { TransferConfig } from "./TransferConfig";

/** A room of the stay for the customer list: who sleeps in it and its meal plan. */
export interface ConfiguredRoom {
  name: string;
  meal_plan: string | null;
  adults: number;
  childAges: number[];
}

export interface Configured {
  /** Accommodation: the rooms in booking order. */
  rooms?: ConfiguredRoom[];
  request: Omit<PartnerQuoteRequest, "nationality_code">;
  quote: PartnerQuote;
  adults: number;
  children: number;
  childAges: number[];
  /** As typed (YYYY-MM-DD), so coming back to this step shows them again. */
  birthDates?: string[];
  subtitle: string;
  /** Summary / client-step title when it differs from the catalogue item (multi-room stays: the building). */
  title?: string;
}

export function Card({ title, text, children }: { title: string; text?: string; children: ReactNode }) {
  const id = title.replace(/\W+/g, "-").toLowerCase();
  return (
    <section className="rounded-card border border-ink-100 bg-white p-5 shadow-card" aria-labelledby={`cfg-${id}`}>
      <h2 id={`cfg-${id}`} className="text-h4 text-ink-900">
        {title}
      </h2>
      {text && <p className="mt-1 text-sm text-ink-500">{text}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Step 2 (Figma 257:35830): date, booking type, travellers or units, add-ons, live POST /partner/quotes summary. */
export function ConfigureStep({
  item,
  nationality,
  onNationality,
  serviceLabel,
  initial,
  onBack,
  onContinue,
}: {
  item: PartnerCatalogueItem;
  nationality: string;
  onNationality: (code: string) => void;
  serviceLabel: string;
  initial?: Configured | null;
  onBack: () => void;
  onContinue: (c: Configured) => void;
}) {
  const t = useTranslations("partnerPanel.newBooking.configure");
  const locale = useLocale() as Locale;
  const { data } = useNationality();
  const group = data?.countries.find((c) => c.code === nationality)?.group;
  const isTrip = item.product_type === "trip" || item.product_type === "package";

  // Unit, tier and add-on prices shown while configuring are the client's nationality group prices.
  const detail = useQuery({
    queryKey: ["partner", "product", item.product_type, item.slug, locale, nationality],
    queryFn: ({ signal }) =>
      item.product_type === "package" ? api.packageDetail(item.slug!, { locale, nationality, signal }) : api.trip(item.slug!, { locale, nationality, signal }),
    enabled: isTrip && Boolean(item.slug),
    staleTime: 5 * 60_000,
    // Same product while configuring: keep the form mounted while the new group's prices load.
    placeholderData: keepPreviousData,
  });

  // Until the product loads (and for transfers): photo, name and "Change".
  const product = (
    <section className="flex items-center gap-4 rounded-card border border-ink-100 bg-white p-4 shadow-card">
      <span className="relative h-16 w-24 shrink-0 overflow-hidden rounded-image bg-partner-100">
        {item.cover_image && <AppImage src={item.cover_image} alt="" fill sizes="96px" className="object-cover" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-ink-900">{item.title}</p>
        <p className="text-sm text-ink-700">{[serviceLabel, item.subtitle].filter(Boolean).join(" · ")}</p>
      </div>
      <Button variant="ghost" onClick={onBack}>
        {t("change")}
      </Button>
    </section>
  );
  const nationalityCard = (
      <Card title={t("nationalityTitle")} text={t("nationalityText")}>
        <NationalityCombobox
          id="cfg-nationality"
          label={t("nationalityTitle")}
          hideLabel
          countries={data?.countries ?? []}
          value={nationality}
          onChange={(c) => c && onNationality(c)}
          suggestions={[nationality]}
          describedBy="cfg-nationality-hint"
          required
        />
        <p id="cfg-nationality-hint" className="mt-1 text-xs text-ink-500">
          {group ? t("groupHint", { group: group.name }) : ""}
        </p>
      </Card>
  );
  const head = (
    <>
      {product}
      {nationalityCard}
    </>
  );
  const common = { item, nationality, serviceLabel, initial, onContinue, onBack, head };

  return isTrip ? (
    detail.isPending ? (
      <Layout head={head} summaryTitle={item.title} summarySubtitle="" live={{ quote: null, loading: true, errors: [] }} serviceLabel={serviceLabel} onContinue={() => {}}>
        <div className="h-80 animate-pulse rounded-card bg-ink-100" aria-busy="true" />
      </Layout>
    ) : detail.data ? (
      <StageHotelsProvider key={item.slug} initial={stagePicks(detail.data, initial)}>
        <TripConfig trip={detail.data} {...common} head={nationalityCard} />
      </StageHotelsProvider>
    ) : (
      <Layout head={head} summaryTitle={item.title} summarySubtitle="" live={{ quote: null, loading: false, errors: [] }} serviceLabel={serviceLabel} onContinue={() => {}}>
        <p className="rounded-card bg-warning-100 p-4 text-ink-900" role="alert">
          {t("loadError")}
        </p>
      </Layout>
    )
  ) : item.product_type === "room" ? (
    <RoomConfig {...common} nationalityCard={nationalityCard} />
  ) : (
    <TransferConfig item={item} nationality={nationality} serviceLabel={serviceLabel} initial={initial} onContinue={onContinue} onBack={onBack} nationalityCard={nationalityCard} />
  );
}

/** Back from the client step: one hotel per package stage, rebuilt from the saved rooms. */
function stagePicks(trip: TripDetail, initial?: Configured | null): StageHotelPicks {
  const picks: StageHotelPicks = {};
  if (trip.type !== "package") return picks;
  for (const r of initial?.request.room_options ?? []) {
    const stage = trip.room_options.find((o) => o.id === r.room_option_id)?.stage_position;
    if (stage == null) continue;
    picks[stage] = { option_id: r.room_option_id, rooms: (picks[stage]?.rooms ?? 0) + 1 };
  }
  return picks;
}

/** Every price of the product on a date (party sizes, child ages, meal plans), at partner price. */
function useProductPrices(item: PartnerCatalogueItem, nationality: string, date: string) {
  const locale = useLocale() as Locale;
  const query = useQuery({
    queryKey: ["partner", "product-prices", item.service, item.id, nationality, date, locale],
    queryFn: ({ signal }) => api.partnerCatalogue({ service: item.service, id: item.id, nationality, date }, { locale, signal }),
    enabled: Boolean(date),
    staleTime: 5 * 60_000,
    placeholderData: keepPreviousData,
  });
  return query.data?.[0]?.prices ?? null;
}

/* ----------------------------------------------------------------- live quote */

export function useLiveQuote(request: Omit<PartnerQuoteRequest, "nationality_code"> | null, nationality: string) {
  const locale = useLocale() as Locale;
  const { hasSession } = useAuth();
  const { currency } = useCurrency();
  const debounced = useDebounced(request, 350);
  const query = useQuery({
    queryKey: ["partner", "quote", debounced, nationality, locale, currency],
    queryFn: ({ signal }) => api.partnerQuote({ ...debounced!, nationality_code: nationality }, { locale, currency, signal }),
    enabled: Boolean(debounced && hasSession && nationality),
    placeholderData: keepPreviousData,
    retry: false,
  });
  const errors = query.error instanceof ApiError ? (query.error.isValidation ? [...new Set(Object.values(query.error.errors).flat())] : [query.error.message]) : [];
  const stale = JSON.stringify(debounced) !== JSON.stringify(request);
  // No request = the choice is not valid: the previous price must not stay on screen.
  return { quote: query.isError || !request ? null : query.data, loading: Boolean(request) && (query.isFetching || stale), errors: request ? errors : [], error: query.error };
}

export function Layout({
  head,
  children,
  summaryTitle,
  summarySubtitle,
  live,
  serviceLabel,
  onContinue,
  blocked,
}: {
  head: ReactNode;
  children: ReactNode;
  summaryTitle: string;
  summarySubtitle: string;
  live: Pick<ReturnType<typeof useLiveQuote>, "quote" | "loading" | "errors">;
  serviceLabel: string;
  onContinue: () => void;
  /** The form itself is not complete (e.g. the room allocation is invalid). */
  blocked?: boolean;
}) {
  const t = useTranslations("partnerPanel.newBooking.configure");
  const ready = !blocked && Boolean(live.quote?.valid) && !live.loading && live.errors.length === 0;
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex min-w-0 flex-col gap-5">
        {head}
        {children}
      </div>
      <div>
        <div className="xl:sticky xl:top-28">
          <PartnerPriceSummary
            title={summaryTitle}
            subtitle={summarySubtitle}
            quote={live.quote}
            loading={live.loading}
            errors={live.errors}
            serviceLabel={serviceLabel}
            footer={
              <Button variant="partner" size="lg" className="w-full" disabled={!ready} onClick={onContinue}>
                {live.loading && <Loader2 className="size-5 animate-spin" aria-hidden />}
                {t("continue")}
              </Button>
            }
          />
        </div>
      </div>
    </div>
  );
}

function ChildAges({ ages, onChange, idPrefix, onDate, birthDates, onBirthDate }: { ages: (number | null)[]; onChange: (ages: (number | null)[]) => void; idPrefix: string; onDate?: string | null; birthDates?: string[]; onBirthDate?: (child: number, date: string) => void }) {
  const t = useTranslations("booking");
  if (!ages.length) return null;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {ages.map((age, i) => (
        <ChildBirthDateField key={i} birthDate={birthDates?.[i]} onBirthDate={onBirthDate && ((d) => onBirthDate(i, d))} id={`${idPrefix}-age-${i}`} label={t("childBirthDate", { n: i + 1 })} onDate={onDate} age={age} onAge={(a) => onChange(ages.map((x, j) => (j === i ? a : x)))} />
      ))}
    </div>
  );
}

export function Counter({ label, hint, value, min, max, onChange }: { label: string; hint?: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  const t = useTranslations("booking");
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <div>
        <p className="font-semibold text-ink-900">{label}</p>
        {hint && <p className="text-xs text-ink-500">{hint}</p>}
      </div>
      <QuantityStepper value={value} min={min} max={max} onChange={onChange} size="sm" label={label} decreaseLabel={t("decrease", { item: label })} increaseLabel={t("increase", { item: label })} />
    </div>
  );
}

/* ----------------------------------------------------------------- trips and packages */

function TripConfig({
  trip,
  item,
  nationality,
  serviceLabel,
  initial,
  onContinue,
  onBack,
  head,
}: {
  trip: TripDetail;
  item: PartnerCatalogueItem;
  nationality: string;
  serviceLabel: string;
  initial?: Configured | null;
  onContinue: (c: Configured) => void;
  onBack: () => void;
  head: ReactNode;
}) {
  const t = useTranslations("partnerPanel.newBooking.configure");
  const tb = useTranslations("booking");
  const te = useTranslations("booking.errors");
  const th = useTranslations("stageHotels");
  const tp = useTranslations("partnerPanel.prices");
  const childLabel = useChildLabel();
  const tr = useTranslations("roomOptions");
  const format = useFormatter();
  const { format: money } = useCurrency();
  const today = useToday();
  const init = initial?.request;
  const [bookingType, setBookingType] = useState<BookingType>(init?.booking_type ?? (trip.booking_types.includes("group") ? "group" : (trip.booking_types[0] ?? "group")));
  const [dateState, setDate] = useState<string | null>(init?.travel_date ?? null);
  const [adults, setAdults] = useState(initial?.adults ?? 2);
  const [childAges, setChildAges] = useState<(number | null)[]>(initial?.childAges ?? []);
  const [birthDates, setBirthDates] = useState<string[]>(initial?.birthDates ?? []);
  const setBirthDate = (child: number, date: string) => setBirthDates((list) => Object.assign([...list], { [child]: date }));
  const [units, setUnits] = useState<Record<number, number>>(() => Object.fromEntries((init?.units ?? []).map((u) => [u.unit_option_id, u.quantity])));
  const [addons, setAddons] = useState<number[]>(() => init?.addons?.map((a) => a.addon_id) ?? trip.addons.filter((a) => a.required).map((a) => a.id));
  // Optional rooms (B2.3): back from the client step, rebuild who sleeps where (children matched by age).
  const [roomPicks, setRoomPicks] = useState<PickedRoomOption[]>(() =>
    (trip.type === "package" ? [] : (init?.room_options ?? [])).map((r, i) => {
      const ages = initial?.childAges ?? [];
      const free = ages.map((_, j) => j);
      const children = r.children_ages.flatMap((age) => {
        const k = free.findIndex((j) => ages[j] === age);
        return k >= 0 ? free.splice(k, 1) : [];
      });
      return { key: `init-${i}`, option_id: r.room_option_id, adults: r.adults, children };
    }),
  );
  // Packages pick one hotel per stage, as on the website; other trips add rooms.
  const stageHotels = useStageHotels();
  const isPackage = trip.type === "package";
  const setStageParty = stageHotels?.setParty;
  useEffect(() => setStageParty?.({ adults, childAges }), [setStageParty, adults, childAges]);
  const roomOptions = isPackage ? stageHotelsPayload(stageHotels?.picks ?? {}, trip.room_options, adults, childAges) : roomOptionsPayload(roomPicks, trip.room_options, adults, childAges);
  const perUnit = trip.pricing_mode === "per_unit";

  const now = today ? parseISODate(today) : null;
  const release = item.release_days ?? 0;
  // Partners book at least `release_days` ahead: the first open date after that.
  const travelDate = dateState ?? (now ? firstAvailableDate(trip, bookingType, addDays(now, Math.max(0, release - 1))) : "");
  const minDate = now ? toISODate(addDays(now, Math.max(1, release))) : undefined;
  const tooSoon = Boolean(release && minDate && travelDate && travelDate < minDate);
  const dateOk = Boolean(now && travelDate && !tooSoon && isDateAvailable(trip, bookingType, travelDate, now));
  const allAges = childAges.every((a) => a != null);
  const unitList = Object.entries(units)
    .filter(([, q]) => q > 0)
    .map(([id, quantity]) => ({ unit_option_id: Number(id), quantity }));
  const visibleAddons = trip.addons.filter((a) => !a.booking_types.length || a.booking_types.includes(bookingType));
  const request: Omit<PartnerQuoteRequest, "nationality_code"> | null =
    travelDate && dateOk && allAges && (!perUnit || unitList.length)
      ? {
          product_type: item.product_type,
          slug: item.slug ?? trip.slug,
          booking_type: bookingType,
          travel_date: travelDate,
          adults,
          children: childAges.length,
          child_ages: childAges as number[],
          ...(perUnit && item.product_type === "trip" ? { units: unitList } : {}),
          addons: addons.filter((id) => visibleAddons.some((a) => a.id === id)).map((id) => ({ addon_id: id, quantity: 1 })),
          ...(roomOptions.length ? { room_options: roomOptions } : {}),
        }
      : null;
  const live = useLiveQuote(request, nationality);
  const prices = useProductPrices(item, nationality, travelDate);
  const validation = validateParty(trip, { adults, children: childAges.length, child_ages: childAges.map((a) => a ?? NaN), units: unitList });
  // Cabins / rooms of a trip that seat everybody: the customer list is then grouped by room.
  const seated = !isPackage && roomOptions.length > 0 && roomOptions.reduce((n, r) => n + r.adults, 0) === adults && roomOptions.reduce((n, r) => n + r.children_ages.length, 0) === childAges.length;
  const tripRooms = seated ? roomOptions.map((r) => ({ name: trip.room_options.find((o) => o.id === r.room_option_id)?.name ?? "", meal_plan: null, adults: r.adults, childAges: r.children_ages })) : undefined;
  const partyErrors = validation.errors.filter((e) => ["maxPersons", "minPersons"].includes(e.key));
  const persons = adults + childAges.length;
  const weekdays = (trip.availability.group?.weekdays ?? []).map((wd) => format.dateTime(new Date(2023, 0, 1 + wd), { weekday: "short" })); // 2023-01-01 was a Sunday
  const pct = item.commission.percent;
  const partnerOf = (amount: number) => round2(amount * (1 - pct / 100));

  // Unit prices follow the season of the chosen travel date (the same rule the quote uses).
  const unitSeason = seasonForDate(trip.price_list, travelDate);
  const dateLabel = travelDate ? format.dateTime(parseISODate(travelDate), { day: "numeric", month: "short", year: "numeric" }) : "";
  const subtitle = [dateLabel, tb(bookingType), t("party", { adults, children: childAges.length })].filter(Boolean).join(" · ");

  return (
    <Layout
      head={null}
      summaryTitle={item.title}
      summarySubtitle={subtitle}
      live={live}
      serviceLabel={serviceLabel}
      blocked={!request}
      onContinue={() => live.quote && request && onContinue({ request, quote: live.quote, adults, children: childAges.length, childAges: childAges as number[], birthDates, subtitle, rooms: tripRooms })}
    >
      <TripDetails trip={trip} item={item} prices={prices} travelDate={travelDate} partnerOf={partnerOf} onChange={onBack} />
      {head}

      {trip.booking_types.length > 0 && (
        <Card title={t("bookingType")}>
          <div role="radiogroup" aria-label={t("bookingType")} className="grid gap-3 sm:grid-cols-2">
            {trip.booking_types.map((bt) => {
              const active = bt === bookingType;
              // Prices of the chosen date once loaded, else the base prices.
              const dated = bt === "private" ? (prices?.tiers.length ? Math.min(...prices.tiers.map((p) => p.customer)) : null) : (prices?.adult?.customer ?? null);
              const from = dated ?? (bt === "private" && trip.private_tiers.length ? Math.min(...trip.private_tiers.map((p) => p.price_per_person)) : trip.price_from);
              return (
                <button
                  key={bt}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    setBookingType(bt);
                    // Keep the date when the other type also runs that day.
                    setDate(now && travelDate && isDateAvailable(trip, bt, travelDate, now) ? travelDate : null);
                  }}
                  className={cn("flex items-start gap-3 rounded-image border p-4 text-start transition-colors", active ? "border-2 border-partner-600 bg-partner-100" : "border-ink-300 bg-white hover:bg-sand-50")}
                >
                  <span className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-2", active ? "border-partner-600" : "border-ink-300")} aria-hidden>
                    {active && <span className="size-2.5 rounded-full bg-partner-600" />}
                  </span>
                  <span>
                    <span className="block font-semibold text-ink-900">{tb(bt)}</span>
                    <span className="block text-sm text-ink-700">{bt === "private" ? t("privateText") : t("groupText")}</span>
                    {from > 0 && (
                      <span className="mt-1 block text-xs font-semibold text-partner-600">
                        {t("fromPrices", { customer: money(from, { decimals: true }), partner: money(partnerOf(from), { decimals: true }) })}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </Card>
      )}

      <Card title={t("dateTravellers")}>
        <div className="flex flex-col gap-4">
          <Field label={t("travelDate")} htmlFor="cfg-date" required>
            <Input id="cfg-date" type="date" className="max-w-60" value={travelDate} min={minDate} onChange={(e) => setDate(e.target.value)} aria-invalid={Boolean(travelDate) && !dateOk ? true : undefined} aria-describedby="cfg-date-rule" required />
          </Field>
          <div id="cfg-date-rule" className="-mt-2 flex flex-col gap-1 text-xs text-ink-500">
            <p>{bookingType === "private" ? tb("privateRule", { hours: trip.availability.private?.lead_time_hours ?? 24 }) : weekdays.length >= 7 ? tb("groupDaily") : weekdays.length ? tb("groupRule", { days: format.list(weekdays, { type: "conjunction" }) }) : ""}</p>
            {release > 0 && <p className="font-semibold text-[#7a5600]">{t("releaseRule", { count: release })}</p>}
            {travelDate && !dateOk && now && (
              <p className="text-sm text-error" role="alert">
                {tooSoon ? t("tooSoon", { count: release }) : bookingType === "private" ? te("privateDate") : te("groupDate")}
              </p>
            )}
          </div>
          <div className="divide-y divide-ink-100">
            <Counter label={tb("adults")} hint={tb("adultsHint")} value={adults} min={1} max={Math.max(1, trip.max_persons || 50)} onChange={setAdults} />
            <Counter
              label={tb("children")}
              hint={tb("childrenHint")}
              value={childAges.length}
              min={0}
              max={20}
              onChange={(n) => setChildAges((prev) => Array.from({ length: n }, (_, i) => prev[i] ?? null))}
            />
          </div>
          <ChildAges ages={childAges} onChange={setChildAges} idPrefix="cfg" onDate={travelDate} birthDates={birthDates} onBirthDate={setBirthDate} />
          {!allAges && <p className="text-sm text-warning">{t("agesRequired")}</p>}
          {partyErrors.map((e) => (
            <p key={e.key} className="text-sm text-error" role="alert">
              {te(e.key, e.values)} {e.key === "maxPersons" && t("bigGroup")}
            </p>
          ))}
        </div>
      </Card>

      {bookingType === "private" && prices && prices.tiers.length > 0 && (
        <Card title={tp("privateTiers")} text={tp("privateTiersText")}>
          <ul className="flex flex-col gap-2">
            {prices.tiers.map((tier) => {
              const on = persons >= tier.min_people && (tier.max_people == null || persons <= tier.max_people);
              return (
                <li key={tier.id} className={cn("flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-control border px-3 py-2.5 text-sm", on ? "border-partner-600 bg-partner-100" : "border-ink-100")} aria-current={on || undefined}>
                  <span className="font-semibold text-ink-900">{tier.max_people == null ? tp("peopleFrom", { from: tier.min_people }) : tier.min_people === tier.max_people ? tp("people", { count: tier.min_people }) : tp("peopleRange", { from: tier.min_people, to: tier.max_people })}</span>
                  <PricePair price={tier} />
                  {tier.children.length > 0 && (
                    <span className="w-full text-xs text-ink-700">
                      {tier.children.map((c) => `${childLabel(c)}: ${c.customer === 0 ? tp("free") : money(c.partner, { decimals: true })}`).join(" · ")}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {bookingType === "group" && !perUnit && prices?.adult && prices.children.length > 0 && (
        <Card title={tp("perPerson")} text={t("childPricesText")}>
          <PriceBreakdown prices={{ ...prices, tiers: [], addons: [] }} />
        </Card>
      )}

      {perUnit && item.product_type === "trip" && trip.unit_options.length > 0 && (
        <Card title={t("units", { unit: trip.unit_label ?? "" })} text={t("unitsText")}>
          <div className="flex flex-col gap-3">
            {trip.unit_options.map((o) => (
              <UnitOptionCard key={o.id} option={o} price={unitSeason?.unit_prices?.[String(o.id)] ?? o.price} partnerPrice={partnerOf(unitSeason?.unit_prices?.[String(o.id)] ?? o.price)} quantity={units[o.id] ?? 0} onChange={(q) => setUnits((u) => ({ ...u, [o.id]: q }))} unitLabel={trip.unit_label ?? ""} />
            ))}
          </div>
          <div className="mt-3">{unitList.length ? <SeatsCheck validation={validation} unitLabel={trip.unit_label || tb("unit")} /> : <p className="text-sm text-warning">{t("unitsRequired")}</p>}</div>
        </Card>
      )}

      {trip.room_options.length > 0 && (
        <Card title={isPackage ? th("title") : tr("title")} text={isPackage ? t("packageRoomsText") : pct > 0 ? t("roomsCommission", { percent: pct }) : undefined}>
          {isPackage ? <StageHotelsPicker options={trip.room_options} stageNames={Object.fromEntries((trip.stages ?? []).map((s, i) => [s.position ?? i + 1, s.destination]))} tone="partner" /> :
          <RoomOptionsPicker options={trip.room_options} adults={adults} childAges={childAges} value={roomPicks} onChange={setRoomPicks} tone="partner" idPrefix="cfg-ro" partnerOf={partnerOf} />}
        </Card>
      )}

      {visibleAddons.length > 0 && (
        <Card title={t("addons")} text={pct > 0 ? t("addonsText", { percent: pct }) : undefined}>
          <div className="flex flex-col gap-3">
            {visibleAddons.map((a) => (
              <AddonOptionCard key={a.id} addon={a} compact partnerOf={partnerOf} checked={a.required || addons.includes(a.id)} onChange={(on) => setAddons((list) => (on ? [...list, a.id] : list.filter((x) => x !== a.id)))} />
            ))}
          </div>
        </Card>
      )}
    </Layout>
  );
}

/* ----------------------------------------------------------------- accommodation */

/** Guests of one stay (backend RoomQuoteRequest). */
const STAY_MAX = 40;
/** The "best combinations" search joins up to 5 rooms (backend RoomCombinationService): larger parties pick the rooms themselves. */
const COMBINATIONS_MAX = 10;

/**
 * Accommodation (B2.1 in the partner panel): building, stay and party, the website's best combinations and
 * RoomAllocationBoard (useMultiRoomStay + MultiRoomPlanner), extra beds / cots, and a live POST /partner/quotes with
 * rooms[] priced for the client's nationality. Accommodation has no commission: the quote says so.
 */
function RoomConfig({
  item,
  nationality,
  serviceLabel,
  initial,
  onContinue,
  onBack,
  head,
  nationalityCard,
}: {
  item: PartnerCatalogueItem;
  nationality: string;
  serviceLabel: string;
  initial?: Configured | null;
  onContinue: (c: Configured) => void;
  onBack: () => void;
  /** Shown while the property loads; then its details take the product's place. */
  head: ReactNode;
  nationalityCard: ReactNode;
}) {
  const t = useTranslations("partnerPanel.newBooking.configure");
  const tb = useTranslations("booking");
  const tm = useTranslations("multiRoom");
  const locale = useLocale() as Locale;
  const format = useFormatter();
  const today = useToday();
  const init = initial?.request;
  const [checkIn, setCheckIn] = useState<string | null>(init?.check_in ?? null);
  const [checkOut, setCheckOut] = useState<string | null>(init?.check_out ?? null);
  const [adults, setAdults] = useState(initial?.adults ?? 2);
  const [childAges, setChildAges] = useState<(number | null)[]>(initial?.childAges ?? []);
  const [birthDates, setBirthDates] = useState<string[]>(initial?.birthDates ?? []);
  const setBirthDate = (child: number, date: string) => setBirthDates((list) => Object.assign([...list], { [child]: date }));

  const slug = item.room?.building.slug ?? "";
  // Room cards (capacity, extra beds / cots and prices) for the client's nationality.
  const building = useQuery({
    queryKey: ["partner", "building", slug, locale, nationality],
    queryFn: ({ signal }) => api.building(slug, { locale, nationality, signal }),
    enabled: Boolean(slug),
    staleTime: 5 * 60_000,
    placeholderData: keepPreviousData,
  });
  const base = today ? parseISODate(today) : null;
  const release = item.release_days ?? 0;
  const minIn = base ? toISODate(addDays(base, release)) : undefined;
  const inDate = checkIn ?? (base ? toISODate(addDays(base, Math.max(7, release))) : "");
  const outDate = checkOut ?? (inDate ? toISODate(addDays(parseISODate(inDate), 2)) : "");
  const nights = inDate && outDate && outDate > inDate ? nightsBetween(inDate, outDate) : 0;
  const datesOk = Boolean(inDate && outDate && outDate > inDate && (!minIn || inDate >= minIn));
  const allAges = childAges.every((a) => a != null);
  const knownAges = childAges.filter((a): a is number => a != null);

  // Free units and the price of every night for these dates, as on the website's Availability table.
  const availability = useQuery({
    queryKey: ["partner", "building-availability", slug, inDate, outDate, locale, nationality],
    queryFn: ({ signal }) => api.rooms({ building: slug, check_in: inDate, check_out: outDate }, { locale, nationality, signal }),
    enabled: Boolean(slug) && datesOk,
    placeholderData: keepPreviousData,
  });
  const property = building.data?.slug === slug ? building.data : null;
  const rooms = useMemo(() => (property ? mergeStayRooms(property.rooms, availability.data?.data ?? []) : []), [property, availability.data]);
  const buildingName = property?.name ?? item.room?.building.name ?? "";
  const prices = useProductPrices(item, nationality, inDate);

  // Start from the room chosen in the catalogue with the whole party in it (or the saved allocation).
  const stay = useMultiRoomStay({
    rooms,
    adults,
    childAges,
    initial: init?.rooms ?? [{ room_id: item.id, adults, children_ages: knownAges, extra_beds: 0, cots: 0 }],
  });
  const combos = useRoomCombinations({ building: slug, checkIn: inDate, checkOut: outDate, adults, childAges: knownAges, nationality, enabled: datesOk && allAges && adults + childAges.length <= COMBINATIONS_MAX });

  const request: Omit<PartnerQuoteRequest, "nationality_code"> | null =
    datesOk && allAges && stay.allocation.length > 0
      ? { product_type: "room", check_in: inDate, check_out: outDate, adults, children: childAges.length, child_ages: knownAges, rooms: stay.allocation }
      : null;
  const live = useLiveQuote(request, nationality);
  const { roomErrors, errors: stayErrors } = splitRoomErrors(live.error);
  const d = (iso: string) => (iso ? format.dateTime(parseISODate(iso), { day: "numeric", month: "short" }) : "");
  const subtitle = [
    inDate && outDate ? `${d(inDate)} – ${d(outDate)}` : "",
    stay.boardRooms.length ? tm("roomsCount", { count: stay.boardRooms.length }) : "",
    t("party", { adults, children: childAges.length }),
  ]
    .filter(Boolean)
    .join(" · ");
  const title = buildingName || item.title;

  const setParty = (nextAdults: number, nextAges: (number | null)[]) => {
    setAdults(nextAdults);
    setChildAges(nextAges);
    stay.clearApplied();
  };

  return (
    <Layout
      head={property ? null : head}
      summaryTitle={title}
      summarySubtitle={subtitle}
      live={live}
      serviceLabel={serviceLabel}
      blocked={!request || stay.clientErrors.length > 0}
      onContinue={() =>
        live.quote && request && onContinue({ request, quote: live.quote, adults, children: childAges.length, childAges: knownAges, birthDates, subtitle, title, rooms: stay.boardRooms.map((r, i) => ({ name: [r.name, r.number].filter(Boolean).join(" "), meal_plan: live.quote?.rooms?.[i]?.meal_plan?.name ?? null, adults: stay.allocation[i].adults, childAges: stay.allocation[i].children_ages })) })
      }
    >
      {property && <StayDetails building={property} rooms={rooms} item={item} prices={prices && item.room ? { name: item.room.name, prices } : null} onChange={onBack} />}
      {property && nationalityCard}

      <Card title={t("stay")} text={t("noCommissionText")}>
        <div className="flex flex-col gap-4">
          <StayDatesField checkIn={inDate} checkOut={outDate} min={minIn} onChange={(i, o) => { setCheckIn(i); setCheckOut(o); }} />
          {release > 0 && <p className="-mt-2 text-xs font-semibold text-[#7a5600]">{t("releaseRule", { count: release })}</p>}
          <div className="divide-y divide-ink-100">
            <Counter label={tb("adults")} value={adults} min={1} max={STAY_MAX} onChange={(n) => setParty(n, childAges)} />
            <Counter label={tb("children")} value={childAges.length} min={0} max={STAY_MAX} onChange={(n) => setParty(adults, Array.from({ length: n }, (_, i) => childAges[i] ?? null))} />
          </div>
          <ChildAges ages={childAges} onChange={(ages) => setParty(adults, ages)} idPrefix="room" onDate={inDate} birthDates={birthDates} onBirthDate={setBirthDate} />
          {!allAges && <p className="text-sm text-warning">{t("agesRequired")}</p>}
        </div>
      </Card>

      <section className="flex flex-col gap-5 rounded-card border border-ink-100 bg-white p-5 shadow-card" aria-labelledby="cfg-rooms-title">
        <div>
          <h2 id="cfg-rooms-title" className="text-h4 text-ink-900">
            {t("roomsTitle")}
          </h2>
          <p className="mt-1 text-sm text-ink-500">{t("roomsText", { building: buildingName || "…" })}</p>
        </div>
        {building.isError ? (
          <p className="rounded-card bg-warning-100 p-4 text-ink-900" role="alert">
            {t("loadError")}
          </p>
        ) : !rooms.length ? (
          <div className="h-40 animate-pulse rounded-card bg-ink-100" aria-busy="true" />
        ) : (
          <MultiRoomPlanner stay={stay} combos={combos} agesOk={allAges} nights={nights} serverRoomErrors={roomErrors} serverErrors={stayErrors} tone="partner" idPrefix="cfg-mr" showCombinations={adults + childAges.length <= COMBINATIONS_MAX} roomPicker={<RoomsPicker rooms={rooms} stay={stay} nights={nights} adults={adults} childCount={childAges.length} />} />
        )}
      </section>
    </Layout>
  );
}
