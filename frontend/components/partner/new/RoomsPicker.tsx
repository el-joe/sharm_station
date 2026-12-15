"use client";

import { includedPlan, MealPlanSelect, planNightSupplement } from "@/components/accommodation/MealPlanSelect";
import { stayPrice } from "@/components/accommodation/property";
import type { MultiRoomStay } from "@/components/accommodation/useMultiRoomStay";
import { AppImage } from "@/components/ui/AppImage";
import { Button } from "@/components/ui/Button";
import { QuantityStepper } from "@/components/ui/QuantityStepper";
import { roomIdOfKey } from "@/lib/allocation";
import type { RoomSummary } from "@/lib/api/types";
import { useCurrency } from "@/lib/currency";
import { cn } from "@/lib/utils";
import { AlarmClock, BedDouble, Check, Maximize2, Plus, Users, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Chip } from "../shared";

/** Partners book at most this many rooms in one booking (backend BuildsQuotes::PARTNER_MAX_ROOMS). */
export const MAX_ROOMS = 10;

/**
 * Rooms of the property for the chosen dates, as on the website's Availability table: photo, capacity, free units,
 * meal plan and the price of the stay, with a quantity per room. Every change seats the party again.
 */
export function RoomsPicker({ rooms, stay, nights, adults, childCount }: { rooms: RoomSummary[]; stay: MultiRoomStay; nights: number; adults: number; childCount: number }) {
  const t = useTranslations("partnerPanel.newBooking.configure.rooms");
  const ta = useTranslations("availability");
  const tr = useTranslations("room");
  const tb = useTranslations("booking");
  const { format: money } = useCurrency();
  // Meal plan chosen before the room is added.
  const [plans, setPlans] = useState<Record<number, number>>({});

  const keysOf = (id: number) => stay.boardRooms.filter((r) => roomIdOfKey(r.key) === id).map((r) => r.key);
  const planOf = (r: RoomSummary) => {
    const chosen = stay.picked.find((p) => p.room_id === r.id)?.meal_plan_id ?? plans[r.id];
    return (r.meal_plans ?? []).find((p) => p.id === chosen) ?? includedPlan(r);
  };
  const setPlan = (r: RoomSummary, id: number) => {
    setPlans((list) => ({ ...list, [r.id]: id }));
    for (const key of keysOf(r.id)) stay.setExtras(key, { meal_plan_id: id });
  };
  const setCount = (r: RoomSummary, count: number) => {
    const others = stay.picked.map((p) => p.room_id).filter((id) => id !== r.id);
    const plan = planOf(r)?.id;
    const current = Object.fromEntries(stay.picked.map((p) => [p.room_id, p.meal_plan_id ?? null]));
    stay.pickRooms([...others, ...Array.from({ length: count }, () => r.id)], { ...current, [r.id]: plan ?? null });
  };

  return (
    <ul className="flex flex-col gap-3" aria-label={t("title")} data-testid="partner-rooms">
      {rooms.map((r) => {
        const off = r.available === false;
        const free = off ? 0 : (r.free_units ?? 1);
        const count = keysOf(r.id).length;
        const perPerson = r.pricing_mode === "per_person";
        const guestAdults = Math.max(1, Math.min(adults, r.max_adults));
        const plan = planOf(r);
        // Price of the room with the adults it takes; children (by age) are added in the summary.
        const extra = planNightSupplement(plan, guestAdults, 0);
        // Per-person rooms show the rate of one adult; the quote prices every guest.
        const total = stayPrice(r, nights, adults + childCount) + extra * nights;
        const nightly = perPerson ? r.price_per_night + (plan && !plan.included ? plan.adult_price : 0) : total / Math.max(1, nights);
        const max = Math.min(free, count + MAX_ROOMS - stay.picked.length);
        return (
          <li
            key={r.id}
            className={cn("flex flex-col gap-3.5 rounded-image border bg-white p-3 sm:flex-row sm:items-center", off ? "border-ink-100 bg-sand-50" : count ? "border-partner-600 ring-1 ring-partner-600" : "border-ink-100 shadow-card")}
            data-selected={count > 0}
          >
            <span className="relative h-40 w-full shrink-0 overflow-hidden rounded-control bg-partner-100 sm:h-[132px] sm:w-[124px]">
              <AppImage src={r.image.url} alt="" fill sizes="(min-width: 640px) 124px, 100vw" className={cn("object-cover", off && "opacity-55")} />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <h3 className={cn("text-[17px] font-bold leading-snug", off ? "text-ink-500" : "text-ink-900")}>{[r.name, r.number].filter(Boolean).join(" · ")}</h3>
              <ul className="flex flex-wrap gap-x-3.5 gap-y-1 text-[13px] text-ink-700 [&_li]:inline-flex [&_li]:items-center [&_li]:gap-1.5 [&_svg]:size-3.5 [&_svg]:shrink-0 [&_svg]:text-ink-500">
                <li><Users aria-hidden />{t("capacity", { adults: r.max_adults, children: r.max_children })}</li>
                {r.bed_label && <li><BedDouble aria-hidden />{r.bed_label}</li>}
                {r.size_m2 ? <li><Maximize2 aria-hidden />{r.size_m2} m²</li> : null}
              </ul>
              <div className="flex flex-wrap gap-1.5">
                {off ? (
                  <Chip icon={<X aria-hidden />} tone="error">{tr(`unavailable.${r.unavailable_reason ?? "booked"}`)}</Chip>
                ) : free <= 2 ? (
                  <Chip icon={<AlarmClock aria-hidden />} tone="error">{t("left", { count: free })}</Chip>
                ) : (
                  <Chip icon={<Check aria-hidden />} tone="success">{t("free", { count: free })}</Chip>
                )}
              </div>
              {!off && plan && <MealPlanSelect room={r} value={plan.id} onChange={(id) => setPlan(r, id)} roomName={r.name} className="sm:max-w-[280px]" />}
            </div>
            <div className="flex items-end justify-between gap-3 sm:w-[126px] sm:shrink-0 sm:flex-col">
              <div className={cn("sm:text-end", off && "opacity-60")}>
                <p className="text-2xl font-bold tabular-nums text-partner-600">{money(nightly)}</p>
                <p className="text-xs text-ink-500">{perPerson ? ta("perPersonNight") : tr("perNight")}</p>
                {!perPerson && plan && !plan.included && <p className="text-xs text-ink-500">{t("forAdults", { count: guestAdults })}</p>}
                {!perPerson && nights > 0 && <p className="text-xs font-semibold text-ink-700">{ta("stayTotal", { count: nights, amount: money(total) })}</p>}
              </div>
              {off ? null : count ? (
                <QuantityStepper size="sm" value={count} min={0} max={max} onChange={(n) => setCount(r, n)} label={ta("quantityLabel", { name: r.name })} decreaseLabel={tb("decrease", { item: r.name })} increaseLabel={tb("increase", { item: r.name })} />
              ) : (
                <Button variant="outline" onClick={() => setCount(r, 1)} disabled={max < 1} aria-label={t("addAria", { name: r.name })} icon={<Plus className="size-4" aria-hidden />} className="border-partner-600 px-3.5 text-sm text-partner-600 hover:bg-partner-100">
                  {t("add")}
                </Button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
