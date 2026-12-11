"use client";

import { Button } from "@/components/ui/Button";
import { AppImage } from "@/components/ui/AppImage";
import { QuantityStepper } from "@/components/ui/QuantityStepper";
import { GuestsField, StayDatesField } from "./StayFields";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import type { RoomSummary } from "@/lib/api/types";
import { Price, useCurrency } from "@/lib/currency";
import { useToday } from "@/lib/hooks";
import { addDays, cn, parseISODate, toISODate } from "@/lib/utils";
import { BedDouble, CalendarDays, Check, ChevronRight, CircleCheck, Coffee, CreditCard, Info, Maximize2, Moon, Pencil, Users, UtensilsCrossed, X, Zap } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useState, useTransition, type FormEvent } from "react";
import { includedPlan, MealPlanSelect, planNightSupplement } from "./MealPlanSelect";
import { MultiRoomBooking } from "./MultiRoomBooking";
import { freeCancellationUntil, stayPrice } from "./property";
import { useSleepsText } from "./PropertyRoomsTable";

export interface Stay {
  check_in?: string;
  check_out?: string;
  adults: number;
  children: number;
}

/**
 * "Availability" section of the property page (Figma Building detail 121:325717, table 2074:36286): one row per
 * room with its stay price and conditions, a quantity per room (0 up to its free units) and a sticky
 * Reserve column. "I'll reserve" hands the chosen rooms to the multi-room flow below (MultiRoomBooking: party
 * allocation, live quote, checkout). Below lg the rows stack and the Reserve column becomes a bottom bar.
 */
export function BuildingAvailability({
  building,
  rooms,
  stay,
  nights,
}: {
  building: { slug: string; name: string; location: string; image: string; deposit_percent: number; taxes_included: boolean; tax_per_night: number };
  rooms: RoomSummary[];
  stay: Stay;
  nights?: number;
}) {
  const t = useTranslations("availability");
  const tr = useTranslations("room");
  const tc = useTranslations("checkout");
  const tb = useTranslations("booking");
  const format = useFormatter();
  const { format: money } = useCurrency();
  const sleeps = useSleepsText();
  const [selected, setSelected] = useState<Record<number, number>>({});
  const [handoff, setHandoff] = useState<{ ids: number[]; key: number; plans: Record<number, number | null> } | null>(null);
  // Meal plan chosen per room type (unset: the room's included plan).
  const [plans, setPlans] = useState<Record<number, number>>({});

  const query: Record<string, string> = { adults: String(stay.adults) };
  if (stay.children) query.children = String(stay.children);
  if (stay.check_in && stay.check_out) Object.assign(query, { check_in: stay.check_in, check_out: stay.check_out });

  const until = freeCancellationUntil(stay.check_in, rooms.find((r) => r.free_cancellation_hours != null)?.free_cancellation_hours);
  const untilText = until ? format.dateTime(until, { day: "numeric", month: "short" }) : null;
  const freeUnits = (r: RoomSummary) => (r.available === false ? 0 : (r.free_units ?? 1));
  // One entry per unit: two units of a room appear twice.
  const chosen = rooms.flatMap((r) => Array.from({ length: Math.min(selected[r.id] ?? 0, freeUnits(r)) }, () => r));
  const guests = stay.adults + stay.children;
  // Every room needs at least one guest: no more rooms than adults + children.
  const roomsLeft = Math.max(0, guests - chosen.length);
  /** The plan of a room and its supplement per night for the party it can hold (estimate; the quote is exact). */
  const planOf = (r: RoomSummary) => (r.meal_plans ?? []).find((p) => p.id === plans[r.id]) ?? includedPlan(r);
  const planGuests = (r: RoomSummary) => ({ adults: Math.max(1, Math.min(stay.adults, r.max_adults)), children: Math.min(stay.children, r.max_children) });
  const planNight = (r: RoomSummary) => {
    const g = planGuests(r);
    return planNightSupplement(planOf(r), g.adults, g.children);
  };
  const roomStay = (r: RoomSummary) => (nights ? stayPrice(r, nights, guests) + planNight(r) * nights : r.price_per_night + planNight(r));
  const total = chosen.reduce((sum, r) => sum + roomStay(r), 0);
  const taxNote = building.taxes_included ? t("taxesIncluded") : building.tax_per_night ? t("taxExtra", { amount: money(building.tax_per_night, { decimals: true }) }) : tr("taxNotIncluded");

  // Hidden once these rooms are in the multi-room step below; it comes back when the selection changes.
  const handedOff = handoff?.ids.join() === chosen.map((r) => r.id).join() && chosen.every((r) => (handoff?.plans[r.id] ?? null) === (planOf(r)?.id ?? null));
  const setQuantity = (id: number, count: number) => setSelected((list) => ({ ...list, [id]: count }));
  const reserve = () => {
    if (!chosen.length) return;
    setHandoff((prev) => ({ ids: chosen.map((r) => r.id), key: (prev?.key ?? 0) + 1, plans: Object.fromEntries(chosen.map((r) => [r.id, planOf(r)?.id ?? null])) }));
    requestAnimationFrame(() => document.getElementById("book-rooms")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  /** Per night (per person for per-person rooms): the stay average with dates, the base price without. */
  const nightly = (r: RoomSummary) => {
    if (!nights || r.stay_price == null) return r.price_per_night;
    const persons = r.pricing_mode === "per_person" ? Math.max(1, Math.min(guests, r.max_total)) : 1;
    return r.stay_price / nights / persons;
  };
  /** Shown price per night (per person for per-person rooms), with the chosen plan's supplement. */
  const shownNightly = (r: RoomSummary) => {
    const plan = planOf(r);
    if (r.pricing_mode === "per_person") return nightly(r) + (plan && !plan.included ? plan.adult_price : 0);
    return nightly(r) + planNight(r);
  };

  const card = (r: RoomSummary) => {
    const off = r.available === false;
    const count = Math.min(selected[r.id] ?? 0, freeUnits(r));
    const picked = count > 0;
    const details = { pathname: `/rooms/${r.id}`, query };
    return (
      <li
        key={r.id}
        className={cn(
          "flex flex-col rounded-card border bg-white md:flex-row md:gap-4 md:p-3.5 lg:gap-5",
          off ? "border-ink-100 bg-sand-50" : picked ? "border-primary-700 ring-1 ring-primary-700" : "border-ink-100 shadow-card",
        )}
        data-available={off ? "false" : "true"}
        data-selected={picked ? "true" : "false"}
        data-testid="availability-row"
      >
        <Link href={details} className="relative block aspect-[16/9] shrink-0 overflow-hidden rounded-t-card bg-ink-100 md:aspect-auto md:h-[170px] md:w-40 md:rounded-image lg:h-[196px] lg:w-[260px]" tabIndex={-1} aria-hidden>
          <AppImage src={r.image.url} alt="" fill sizes="(min-width: 1024px) 260px, (min-width: 768px) 160px, 100vw" className={cn("object-cover", off && "opacity-55")} />
          {r.few_left && !off && (
            <span className="absolute start-2.5 top-2.5 rounded-pill bg-error px-2.5 py-1 text-xs font-bold text-white">{t("onlyLeft", { count: freeUnits(r) })}</span>
          )}
        </Link>
        <div className="flex min-w-0 flex-1 flex-col gap-4 p-4 md:flex-row md:gap-5 md:p-0">
          <div className="flex min-w-0 flex-1 flex-col gap-2 md:pt-1">
            <h3 className={cn("font-display text-xl font-semibold leading-tight lg:text-[22px]", off ? "text-ink-500" : "text-ink-900")}>
              <Link href={details} className="hover:underline">{r.name}</Link>
            </h3>
            {r.view && <p className="text-sm text-ink-500">{r.view}</p>}
            <ul className={cn("flex flex-col gap-1.5 text-sm", off ? "text-ink-500" : "text-ink-700")}>
              <li className="flex items-center gap-2"><Users className="size-4 shrink-0 text-ink-500" aria-hidden />{sleeps(r)}</li>
              {r.bed_label && <li className="flex items-center gap-2"><BedDouble className="size-4 shrink-0 text-ink-500" aria-hidden />{r.bed_label}</li>}
              {r.size_m2 ? <li className="flex items-center gap-2"><Maximize2 className="size-4 shrink-0 text-ink-500" aria-hidden />{r.size_m2} m²</li> : null}
            </ul>
            <Link href={details} className="inline-flex min-h-8 items-center gap-1.5 self-start text-sm font-semibold text-primary-700 underline underline-offset-2 hover:text-ink-900">
              <Info className="size-4" aria-hidden /> {t("roomDetails")}
            </Link>
            {off && (
              <p className="flex items-center gap-1.5 text-sm font-semibold text-error" data-testid="unavailable-reason">
                <X className="size-4 shrink-0" aria-hidden />{tr(`unavailable.${r.unavailable_reason ?? "booked"}`)}
              </p>
            )}
          </div>
          <div className="flex flex-col gap-2.5 border-t border-ink-100 pt-4 md:w-[262px] md:shrink-0 md:border-s md:border-t-0 md:ps-5 md:pt-1 lg:w-[300px]">
            {r.meal_plans?.length ? (
              <MealPlanSelect room={r} value={plans[r.id]} onChange={(id) => setPlans((list) => ({ ...list, [r.id]: id }))} roomName={r.name} />
            ) : (
              <p className={cn("flex items-center gap-2 rounded-control px-3 py-2 text-[13px] font-semibold", r.breakfast_included ? "bg-success-100 text-success" : "bg-ink-100 text-ink-700")}>
                {r.breakfast_included ? <Coffee className="size-4" aria-hidden /> : <UtensilsCrossed className="size-4" aria-hidden />}
                {r.breakfast_included ? tr("breakfastIncluded") : t("roomOnly")}
              </p>
            )}
            {off ? (
              <div className="text-ink-500">
                <p className="font-semibold">{t("notBookable")}</p>
                <p className="mt-1 text-[13px]">{t("tryOther")}</p>
              </div>
            ) : (
              <>
                <div>
                  <Price amount={shownNightly(r)} className="text-[32px] font-extrabold leading-tight text-cta-600" />
                  <p className="text-[13px] text-ink-700">{r.pricing_mode === "per_person" ? t("perPersonNight") : tr("perNight")}</p>
                  {planOf(r) && !planOf(r)!.included && (
                    <p className="text-xs font-semibold text-success" data-testid="meal-plan-note">
                      {r.pricing_mode === "per_person" ? t("planIncl", { plan: planOf(r)!.name }) : t("planInclFor", { plan: planOf(r)!.name, adults: planGuests(r).adults, children: planGuests(r).children })}
                    </p>
                  )}
                </div>
                <p className="text-xs text-ink-500">
                  {nights ? <>{t("stayTotal", { count: nights, amount: money(roomStay(r)) })} · </> : null}
                  {taxNote}
                </p>
                {r.free_cancellation && untilText && <p className="flex items-center gap-1.5 text-xs font-medium text-success"><Check className="size-3.5" aria-hidden />{t("freeCancellationBefore", { date: untilText })}</p>}
                {picked ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex h-11 items-center gap-1.5 rounded-control bg-primary-100 px-3.5 font-bold text-primary-700"><Check className="size-[18px]" aria-hidden />{t("selected")}</span>
                    <QuantityStepper
                      value={count}
                      min={0}
                      max={Math.min(freeUnits(r), count + roomsLeft)}
                      onChange={(n) => setQuantity(r.id, n)}
                      label={t("quantityLabel", { name: r.name })}
                      decreaseLabel={tb("decrease", { item: r.name })}
                      increaseLabel={tb("increase", { item: r.name })}
                      size="sm"
                    />
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setQuantity(r.id, 1)}
                    disabled={roomsLeft === 0}
                    className="inline-flex h-12 items-center justify-center gap-1.5 rounded-control bg-gradient-to-r from-[#d0600f] to-cta-700 font-semibold text-white shadow-cta transition hover:brightness-110 disabled:cursor-not-allowed disabled:from-ink-300 disabled:to-ink-300 disabled:shadow-none disabled:hover:brightness-100"
                    aria-label={t("selectRoomAria", { name: r.name })}
                    data-testid="select-room"
                  >
                    {t("selectRoom")} <ChevronRight className="size-[18px] rtl:rotate-180" aria-hidden />
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </li>
    );
  };

  const trust = [
    { Icon: CircleCheck, tone: "text-success", title: tr("freeCancellation"), text: untilText ? t("trustCancelUntil", { date: untilText }) : t("trustCancel") },
    { Icon: CreditCard, tone: "text-primary-700", title: t("trustPayTitle", { percent: building.deposit_percent }), text: t("trustPayText") },
    { Icon: Zap, tone: "text-cta-600", title: t("trustInstantTitle"), text: t("trustInstantText") },
  ];

  return (
    <>
      <section id="availability" aria-labelledby="availability-title" className="scroll-mt-28">
        <p className="text-eyebrow mb-2 text-brand-700">{t("eyebrow")}</p>
        <h2 className="mb-4 flex flex-wrap items-baseline gap-x-2.5">
          <span id="availability-title" className="text-h3 text-ink-900">{t("title")}</span>
          {nights ? <span className="text-sm text-ink-500 md:text-[17px]">{t("withPrices")}</span> : null}
        </h2>
        <StayBar slug={building.slug} stay={stay} nights={nights} />

        {chosen.length > 0 && roomsLeft === 0 && (
          <p className="mt-5 flex items-start gap-2 rounded-control bg-primary-100 px-4 py-3 text-sm text-primary-700" role="status" data-testid="rooms-cap">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden />{t("roomsCap", { count: guests })}
          </p>
        )}
        <ul className="mt-5 flex flex-col gap-3.5 md:gap-4">{rooms.map(card)}</ul>

        <ul className="mt-5 grid gap-4 rounded-card bg-sand-50 px-5 py-4 md:grid-cols-3 md:gap-6" aria-label={t("trustLabel")}>
          {trust.map(({ Icon, tone, title, text }) => (
            <li key={title} className="flex items-center gap-3">
              <Icon className={cn("size-6 shrink-0", tone)} aria-hidden />
              <span><span className={cn("block text-[15px] font-bold", Icon === CircleCheck ? "text-success" : "text-ink-900")}>{title}</span><span className="block text-[13px] text-ink-700">{text}</span></span>
            </li>
          ))}
        </ul>
      </section>

      {chosen.length > 0 && !handedOff && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-ink-100 bg-white pb-[max(12px,env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_24px_rgb(7_10_57/0.1)]" data-testid="availability-bar" role="region" aria-label={t("reserveLabel")}>
          <div className="container-page flex items-center justify-between gap-4">
            <p className="min-w-0 text-sm text-ink-700">
              <span className="block font-semibold text-ink-900 md:font-normal md:text-ink-700">
                <span className="md:hidden">{t("roomsCount", { count: chosen.length })}</span>
                <span className="hidden md:inline">{nights ? t("roomsForNights", { count: chosen.length, nights, guests: tc("party", { adults: stay.adults, children: stay.children }) }) : t("roomsCount", { count: chosen.length })}</span>
              </span>
              <Price amount={total} className="font-display text-xl font-semibold text-ink-900 md:text-[28px]" />
              {nights ? <span className="block text-xs text-ink-500 md:hidden">{t("nights", { count: nights })}</span> : null}
              {!nights && <span className="text-xs"> {t("perNightTaxes", { taxes: taxNote })}</span>}
            </p>
            <div className="flex items-center gap-4">
              <p className="hidden text-[13px] text-ink-700 md:block">{t("barNote", { taxes: taxNote, percent: building.deposit_percent })}</p>
              <Button size="lg" onClick={reserve} data-testid="availability-reserve">{t("reserve")} <ChevronRight className="size-[18px] rtl:rotate-180" aria-hidden /></Button>
            </div>
          </div>
        </div>
      )}

      {rooms.length > 0 && (
        <div className="mt-12">
          <MultiRoomBooking building={{ slug: building.slug, name: building.name, location: building.location }} rooms={rooms} image={building.image} handoff={handoff} />
        </div>
      )}
    </>
  );
}

/** Dates and guests of the property page: without dates it prompts for them (prices then show per night only). */
function StayBar({ slug, stay, nights }: { slug: string; stay: Stay; nights?: number }) {
  const t = useTranslations("availability");
  const tc = useTranslations("checkout");
  const format = useFormatter();
  const [editing, setEditing] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const today = useToday();
  const [pending, startTransition] = useTransition();
  const defaultIn = today ? toISODate(addDays(parseISODate(today), 14)) : "";
  const [checkIn, setIn] = useState(stay.check_in ?? "");
  const [checkOut, setOut] = useState(stay.check_out ?? "");
  const [adults, setAdults] = useState(stay.adults);
  const [children, setChildren] = useState(stay.children);
  const inValue = checkIn || defaultIn;
  const outValue = checkOut || (inValue ? toISODate(addDays(parseISODate(inValue), 3)) : "");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setEditing(false);
    startTransition(() =>
      router.push(
        { pathname: pathname || `/buildings/${slug}`, query: { check_in: inValue, check_out: outValue, adults: String(adults), ...(children ? { children: String(children) } : {}) } },
        { scroll: false },
      ),
    );
  };

  if (stay.check_in && stay.check_out && !editing) {
    // Phones: "10 Feb 2027"; desktop: "Wed, 10 Feb 2027".
    const day = (iso: string) => (
      <>
        <span className="lg:hidden">{format.dateTime(parseISODate(iso), { day: "numeric", month: "short", year: "numeric" })}</span>
        <span className="hidden lg:inline">{format.dateTime(parseISODate(iso), { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</span>
      </>
    );
    const item = "flex items-center gap-2.5";
    return (
      <div className="flex flex-col gap-3 rounded-card border border-ink-100 bg-white p-3.5 shadow-card sm:flex-row sm:items-center sm:justify-between md:px-5 md:py-3.5" data-testid="stay-summary">
        <dl className="grid min-w-0 flex-1 grid-cols-2 gap-x-4 gap-y-2 lg:flex lg:items-center lg:justify-between lg:gap-0 lg:pe-4 [&>div]:lg:flex-1 [&>div:not(:last-child)]:lg:border-e [&>div:not(:last-child)]:lg:border-ink-100 [&>div:not(:first-child)]:lg:justify-center">
          <div className={item}>
            <CalendarDays className="size-[22px] shrink-0 text-primary-700" aria-hidden />
            <span><dt className="text-xs text-ink-500">{t("checkIn")}</dt><dd className="text-[15px] font-bold text-ink-900">{day(stay.check_in)}</dd></span>
          </div>
          <div className={item}>
            <CalendarDays className="size-[22px] shrink-0 text-primary-700" aria-hidden />
            <span><dt className="text-xs text-ink-500">{t("checkOut")}</dt><dd className="text-[15px] font-bold text-ink-900">{day(stay.check_out)}</dd></span>
          </div>
          <div className={item}>
            <Moon className="size-[22px] shrink-0 text-primary-700" aria-hidden />
            <span><dt className="sr-only">{t("nightsLabel")}</dt><dd className="text-[15px] font-bold text-ink-900">{t("nights", { count: nights ?? 0 })}</dd></span>
          </div>
          <div className={item}>
            <Users className="size-[22px] shrink-0 text-primary-700" aria-hidden />
            <span><dt className="sr-only">{t("guestsLabel")}</dt><dd className="text-[15px] font-bold text-ink-900">{tc("party", { adults: stay.adults, children: stay.children })}</dd></span>
          </div>
        </dl>
        <Button variant="outline" onClick={() => setEditing(true)} className="shrink-0 self-start border-ink-300 sm:self-center" data-testid="stay-edit">
          <Pencil className="size-4" aria-hidden /> {t("edit")}
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className={cn("rounded-card border p-4 transition-opacity md:p-5", stay.check_in ? "border-ink-100 bg-white" : "border-brand-500 bg-brand-100/50", pending && "opacity-60")} aria-label={t("stayForm")}>
      {!stay.check_in && (
        <p className="mb-3 flex items-center gap-2 font-semibold text-ink-900"><CalendarDays className="size-5 shrink-0 text-brand-700" aria-hidden />{t("datesPrompt")}</p>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto] lg:items-end">
        <StayDatesField label={t("dates")} checkIn={inValue} checkOut={outValue} min={today ?? undefined} onChange={(i, o) => { setIn(i); setOut(o); }} />
        <GuestsField adults={adults} childCount={children} maxAdults={10} maxChildren={6} onChange={(a, c) => { setAdults(a); setChildren(c); }} />
        <Button type="submit" className="h-12 sm:col-span-2 lg:col-span-1">{t("update")}</Button>
      </div>
    </form>
  );
}
