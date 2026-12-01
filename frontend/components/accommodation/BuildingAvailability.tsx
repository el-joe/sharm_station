"use client";

import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Field";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import type { RoomSummary } from "@/lib/api/types";
import { Price, useCurrency } from "@/lib/currency";
import { useToday } from "@/lib/hooks";
import { addDays, cn, parseISODate, toISODate } from "@/lib/utils";
import { Baby, BedDouble, Check, CalendarDays, Info, Search, User } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useId, useState, useTransition, type FormEvent } from "react";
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
 * room with its stay price and conditions, a 0/1 quantity per room (rooms are individual units) and a sticky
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
  const format = useFormatter();
  const { format: money } = useCurrency();
  const sleeps = useSleepsText();
  const [selected, setSelected] = useState<number[]>([]);
  const [handoff, setHandoff] = useState<{ ids: number[]; key: number } | null>(null);

  const query: Record<string, string> = { adults: String(stay.adults) };
  if (stay.children) query.children = String(stay.children);
  if (stay.check_in && stay.check_out) Object.assign(query, { check_in: stay.check_in, check_out: stay.check_out });

  const until = freeCancellationUntil(stay.check_in, rooms.find((r) => r.free_cancellation_hours != null)?.free_cancellation_hours);
  const untilText = until ? format.dateTime(until, { day: "numeric", month: "short" }) : null;
  const leftOfType = (r: RoomSummary) => rooms.filter((x) => x.available !== false && x.room_type === r.room_type).length;
  const chosen = rooms.filter((r) => selected.includes(r.id));
  const guests = stay.adults + stay.children;
  const total = chosen.reduce((sum, r) => sum + (nights ? stayPrice(r, nights, guests) : r.price_per_night), 0);
  const taxNote = building.taxes_included ? t("taxesIncluded") : building.tax_per_night ? t("taxExtra", { amount: money(building.tax_per_night, { decimals: true }) }) : tr("taxNotIncluded");

  const toggle = (id: number, on: boolean) => setSelected((list) => (on ? [...new Set([...list, id])] : list.filter((x) => x !== id)));
  const reserve = () => {
    if (!chosen.length) return;
    setHandoff((prev) => ({ ids: chosen.map((r) => r.id), key: (prev?.key ?? 0) + 1 }));
    requestAnimationFrame(() => document.getElementById("book-rooms")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const guestIcons = (r: RoomSummary) => (
    <span className="flex flex-wrap items-center gap-0.5" aria-hidden>
      {Array.from({ length: Math.min(r.max_adults, 4) }, (_, i) => <User key={`a${i}`} className="size-4" />)}
      {Array.from({ length: Math.min(r.max_children, 3) }, (_, i) => <Baby key={`c${i}`} className="size-4" />)}
    </span>
  );

  const choices = (r: RoomSummary) => (
    <ul className="flex flex-col gap-1 text-sm">
      {r.free_cancellation && (
        <li className="flex items-start gap-1.5 text-success"><Check className="mt-0.5 size-4 shrink-0" aria-hidden />{untilText ? t("freeCancellationBefore", { date: untilText }) : tr("freeCancellation")}</li>
      )}
      {r.breakfast_included && (
        <li className="flex items-start gap-1.5 text-success"><Check className="mt-0.5 size-4 shrink-0" aria-hidden />{tr("breakfastIncluded")}</li>
      )}
      {building.deposit_percent > 0 && (
        <li className="flex items-start gap-1.5 text-ink-700"><Info className="mt-0.5 size-4 shrink-0" aria-hidden />{t("deposit", { percent: building.deposit_percent })}</li>
      )}
      {r.few_left && r.available !== false && <li className="font-medium text-error">{t("onlyLeft", { count: leftOfType(r) })}</li>}
    </ul>
  );

  const perUnit = (r: RoomSummary) => (r.pricing_mode === "per_person" ? t("perPersonNight") : tr("perNight"));

  const price = (r: RoomSummary, align: "end" | "start" = "end") => {
    const off = r.available === false;
    return (
      <div className={cn("flex flex-col gap-0.5", align === "end" ? "items-end text-end" : "items-start")}>
        {nights ? (
          off ? <span className="text-xl font-semibold text-ink-500"><span aria-hidden>—</span><span className="sr-only">{t("notBookable")}</span></span> : <Price amount={stayPrice(r, nights, guests)} className="font-display text-2xl font-semibold text-ink-900" />
        ) : null}
        <span className={cn(nights ? "text-sm text-ink-700" : cn("font-display text-2xl font-semibold", off ? "text-ink-500" : "text-ink-900"))}>
          <Price amount={r.price_per_night} />
          {nights ? <> {perUnit(r)}</> : null}
        </span>
        {!nights && <span className="text-sm text-ink-700">{perUnit(r)}</span>}
        <span className="text-xs text-ink-500">{taxNote}</span>
      </div>
    );
  };

  const quantity = (r: RoomSummary) =>
    r.available === false ? (
      <span className="text-sm text-ink-500">{t("unavailable")}</span>
    ) : (
      <Select
        value={selected.includes(r.id) ? "1" : "0"}
        onChange={(e) => toggle(r.id, e.target.value === "1")}
        aria-label={t("quantityLabel", { name: r.name })}
        searchable={false}
        className="w-20"
        data-testid="room-quantity"
      >
        <option value="0">0</option>
        <option value="1">1</option>
      </Select>
    );

  const roomInfo = (r: RoomSummary) => {
    const off = r.available === false;
    return (
      <>
        <Link href={{ pathname: `/rooms/${r.id}`, query }} className={cn("font-semibold underline underline-offset-2", off ? "text-ink-500" : "text-primary-700 hover:text-ink-900")}>
          {r.name}
        </Link>
        <p className={cn("mt-1 flex items-center gap-1.5 text-sm", off ? "text-ink-500" : "text-ink-900")}>
          <BedDouble className="size-4 shrink-0" aria-hidden />
          {[r.bed_label, r.size_m2 ? `${r.size_m2} m²` : null].filter(Boolean).join(" · ")}
        </p>
        {r.amenities.length > 0 && <p className="mt-0.5 text-sm text-ink-500">{[r.view, ...r.amenities].filter(Boolean).slice(0, 5).join(" · ")}</p>}
        {off && <p className="mt-1 text-sm font-medium text-error" data-testid="unavailable-reason">{tr(`unavailable.${r.unavailable_reason ?? "booked"}`)}</p>}
      </>
    );
  };

  const reassurance = (
    <ul className="flex flex-col gap-1.5 text-sm text-ink-700">
      {[t("reassure1"), t("reassure2", { percent: building.deposit_percent }), t("reassure3")].map((line) => (
        <li key={line} className="flex items-start gap-1.5"><Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />{line}</li>
      ))}
    </ul>
  );

  return (
    <>
      <section id="availability" aria-labelledby="availability-title" className="scroll-mt-28">
        <p className="text-eyebrow mb-3 text-brand-700">{t("eyebrow")}</p>
        <h2 id="availability-title" className="text-h3 mb-4 text-ink-900">{t("title")}</h2>
        <StayBar slug={building.slug} stay={stay} />

        {/* Desktop: table + Reserve column */}
        <div className="mt-6 hidden overflow-hidden rounded-card border border-ink-100 bg-white shadow-card lg:grid lg:grid-cols-[minmax(0,1fr)_264px]">
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">{t("tableCaption", { name: building.name })}</caption>
            <thead className="bg-primary-700 text-white">
              <tr>
                <th scope="col" className="px-4 py-3 text-start font-semibold">{t("colRoomType")}</th>
                <th scope="col" className="px-3 py-3 text-start font-semibold">{t("colSleeps")}</th>
                <th scope="col" className="px-3 py-3 text-end font-semibold">{nights ? t("colPriceFor", { count: nights }) : t("colPricePerNight")}</th>
                <th scope="col" className="px-3 py-3 text-start font-semibold">{t("colChoices")}</th>
                <th scope="col" className="px-3 py-3 text-start font-semibold">{t("colRooms")}</th>
              </tr>
            </thead>
            <tbody>
              {rooms.map((r) => {
                const off = r.available === false;
                return (
                  <tr key={r.id} className={cn("border-t border-ink-100 align-top [&>*]:border-e [&>*]:border-ink-100 [&>*:last-child]:border-e-0", off && "bg-sand-50")} data-available={off ? "false" : "true"} data-testid="availability-row">
                    <th scope="row" className="px-4 py-3 text-start font-normal">{roomInfo(r)}</th>
                    <td className={cn("px-3 py-3", off ? "text-ink-500" : "text-ink-900")}>
                      {guestIcons(r)}
                      <p className="mt-1 text-sm">{sleeps(r)}</p>
                    </td>
                    <td className="px-3 py-3">{price(r)}</td>
                    <td className={cn("px-3 py-3", off && "opacity-50")}>{choices(r)}</td>
                    <td className="px-3 py-3">{quantity(r)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <aside className="border-s border-ink-100 bg-sand-50 p-4" aria-label={t("reserveLabel")}>
            <div className="sticky top-28 flex flex-col gap-3">
              {chosen.length > 0 ? (
                <>
                  <p className="text-sm text-ink-700">{t("roomsFor", { count: chosen.length })}</p>
                  <p><Price amount={total} className="font-display text-[32px] font-semibold leading-10 text-ink-900" /></p>
                  <p className="text-sm text-ink-700">{nights ? t("nightsTaxes", { count: nights, taxes: taxNote }) : t("perNightTaxes", { taxes: taxNote })}</p>
                </>
              ) : (
                <p className="text-sm text-ink-700">{t("selectPrompt")}</p>
              )}
              <Button size="lg" className="w-full" disabled={!chosen.length} onClick={reserve} data-testid="availability-reserve">{t("reserve")}</Button>
              {reassurance}
            </div>
          </aside>
        </div>

        {/* Mobile: stacked room blocks */}
        <ul className="mt-6 flex flex-col gap-4 lg:hidden">
          {rooms.map((r) => {
            const off = r.available === false;
            return (
              <li key={r.id} className={cn("rounded-card border border-ink-100 bg-white p-4 shadow-card", off && "bg-sand-50 shadow-none")} data-available={off ? "false" : "true"} data-testid="availability-row">
                {roomInfo(r)}
                <div className={cn("mt-3 flex items-center gap-2 text-sm", off ? "text-ink-500" : "text-ink-900")}>
                  {guestIcons(r)}
                  <span>{sleeps(r)}</span>
                </div>
                <div className={cn("mt-3", off && "opacity-50")}>{choices(r)}</div>
                <div className="mt-3 flex items-end justify-between gap-3 border-t border-ink-100 pt-3">
                  {price(r, "start")}
                  {quantity(r)}
                </div>
              </li>
            );
          })}
        </ul>
        <div className="mt-4 lg:hidden">{reassurance}</div>
      </section>

      {chosen.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-ink-100 bg-white px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_24px_rgb(7_10_57/0.08)] lg:hidden" data-testid="availability-bar">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-ink-700">
              {t("roomsCount", { count: chosen.length })} · <Price amount={total} className="text-lg font-semibold text-ink-900" />
            </p>
            <Button onClick={reserve}>{t("reserve")}</Button>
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
function StayBar({ slug, stay }: { slug: string; stay: Stay }) {
  const t = useTranslations("availability");
  const ta = useTranslations("accommodation");
  const router = useRouter();
  const pathname = usePathname();
  const today = useToday();
  const id = useId();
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
    startTransition(() =>
      router.push(
        { pathname: pathname || `/buildings/${slug}`, query: { check_in: inValue, check_out: outValue, adults: String(adults), ...(children ? { children: String(children) } : {}) } },
        { scroll: false },
      ),
    );
  };

  return (
    <form onSubmit={submit} className={cn("rounded-card border p-4 transition-opacity md:p-5", stay.check_in ? "border-ink-100 bg-white" : "border-brand-500 bg-brand-100/50", pending && "opacity-60")} aria-label={t("stayForm")}>
      {!stay.check_in && (
        <p className="mb-3 flex items-center gap-2 font-semibold text-ink-900"><CalendarDays className="size-5 shrink-0 text-brand-700" aria-hidden />{t("datesPrompt")}</p>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_0.6fr_0.6fr_auto] lg:items-end">
        <Field label={ta("checkIn")} htmlFor={`${id}-in`}>
          <Input id={`${id}-in`} type="date" value={inValue} min={today ?? undefined} onChange={(e) => {
            const v = e.target.value;
            setIn(v);
            if (v && outValue <= v) setOut(toISODate(addDays(parseISODate(v), 1)));
          }} />
        </Field>
        <Field label={ta("checkOut")} htmlFor={`${id}-out`}>
          <Input id={`${id}-out`} type="date" value={outValue} min={inValue || undefined} onChange={(e) => setOut(e.target.value)} />
        </Field>
        <Field label={ta("adults")} htmlFor={`${id}-a`}>
          <Select id={`${id}-a`} value={adults} onChange={(e) => setAdults(Number(e.target.value))}>
            {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (<option key={n} value={n}>{n}</option>))}
          </Select>
        </Field>
        <Field label={ta("children")} htmlFor={`${id}-c`}>
          <Select id={`${id}-c`} value={children} onChange={(e) => setChildren(Number(e.target.value))}>
            {Array.from({ length: 7 }, (_, i) => i).map((n) => (<option key={n} value={n}>{n}</option>))}
          </Select>
        </Field>
        <Button type="submit" className="h-12 sm:col-span-2 lg:col-span-1" icon={<Search className="size-5" aria-hidden />}>{t("check")}</Button>
      </div>
    </form>
  );
}
