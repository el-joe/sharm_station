"use client";

import { Badge } from "@/components/ui/Badge";
import { QuantityStepper } from "@/components/ui/QuantityStepper";
import { SelectMenu } from "@/components/ui/SelectMenu";
import { Switch } from "@/components/ui/Switch";
import type { RoomOption, RoomOptionSelection } from "@/lib/api/types";
import { useCurrency } from "@/lib/currency";
import { cn } from "@/lib/utils";
import { AlertCircle, BedDouble } from "lucide-react";
import { useTranslations } from "next-intl";
import { createContext, useContext, useId, useState, type ReactNode } from "react";

/** Hotel chosen for one package stage: the room option (a hotel of that stage) and how many rooms. */
export interface StageHotelPick {
  option_id: number;
  rooms: number;
}

export type StageHotelPicks = Record<number, StageHotelPick>;

interface Party {
  adults: number;
  childAges: (number | null)[];
}

interface StageHotelsContext {
  picks: StageHotelPicks;
  setPicks: (next: StageHotelPicks) => void;
  party: Party;
  setParty: (party: Party) => void;
}

const Ctx = createContext<StageHotelsContext | null>(null);

/**
 * Package page (Figma "Package states: stage, hotel option, price"): the itinerary stages and the booking card
 * share the hotel picked per stage, so turning a hotel on in one shows it in the other.
 */
export function StageHotelsProvider({ children, initial }: { children: ReactNode; /** Back from a later step: the hotels already chosen. */ initial?: StageHotelPicks }) {
  const [picks, setPicks] = useState<StageHotelPicks>(initial ?? {});
  const [party, setParty] = useState<Party>({ adults: 2, childAges: [] });
  return <Ctx.Provider value={{ picks, setPicks, party, setParty }}>{children}</Ctx.Provider>;
}

export const useStageHotels = () => useContext(Ctx);

/**
 * Split the party over `rooms` rooms of one hotel: adults spread evenly (each room keeps an adult, SRS 7.2),
 * children go to the room with the most free space. Null when the party cannot sleep in that many rooms.
 */
export function splitRooms(option: RoomOption, rooms: number, adults: number, childCount: number): { adults: number; children: number[] }[] | null {
  const { max_adults, max_children, max_total } = option.capacity;
  if (rooms < 1 || rooms > adults || rooms > option.max_quantity) return null;
  const out = Array.from({ length: rooms }, (_, i) => ({ adults: Math.floor(adults / rooms) + (i < adults % rooms ? 1 : 0), children: [] as number[] }));
  if (out.some((r) => r.adults > max_adults || r.adults > max_total)) return null;
  for (let c = 0; c < childCount; c++) {
    const free = out
      .filter((r) => r.children.length < max_children && r.adults + r.children.length < max_total)
      .sort((a, b) => a.adults + a.children.length - (b.adults + b.children.length))[0];
    if (!free) return null;
    free.children.push(c);
  }
  return out;
}

/** Fewest rooms of this hotel that fit the party, or null when no allowed number does. */
export function minRooms(option: RoomOption, adults: number, childCount: number): number | null {
  for (let n = 1; n <= Math.min(adults, option.max_quantity); n++) if (splitRooms(option, n, adults, childCount)) return n;
  return null;
}

/** Room count clamped to what fits the party (null: the hotel cannot take this party). */
export function roomsFor(pick: StageHotelPick, option: RoomOption, adults: number, childCount: number): number | null {
  const min = minRooms(option, adults, childCount);
  return min == null ? null : Math.min(Math.max(pick.rooms, min), Math.min(adults, option.max_quantity));
}

/** Picked stage hotels -> room_options[] for the quote / booking. */
export function stageHotelsPayload(picks: StageHotelPicks, options: RoomOption[], adults: number, childAges: (number | null)[]): RoomOptionSelection[] {
  return Object.values(picks).flatMap((pick) => {
    const option = options.find((o) => o.id === pick.option_id);
    const rooms = option ? roomsFor(pick, option, adults, childAges.length) : null;
    const split = option && rooms ? splitRooms(option, rooms, adults, childAges.length) : null;
    return (split ?? []).map((r) => ({
      room_option_id: option!.id,
      adults: r.adults,
      children_ages: r.children.map((c) => childAges[c]).filter((a): a is number => a != null),
    }));
  });
}

/**
 * One stage's optional hotel: a switch, then the hotel (one of the stage's room options) and the rooms needed.
 * `variant="card"` is the booking card row, `"stage"` the block inside the itinerary stage.
 */
export function StageHotelControl({ stage, name, nights, options, variant, tone }: { stage: number; name: string; nights: number; options: RoomOption[]; variant: "card" | "stage"; tone?: "partner" }) {
  const t = useTranslations("stageHotels");
  const tr = useTranslations("roomOptions");
  const { format: money } = useCurrency();
  const ctx = useStageHotels();
  const id = useId();
  if (!ctx || !options.length) return null;
  const { picks, setPicks, party } = ctx;
  const pick = picks[stage];
  const option = pick ? options.find((o) => o.id === pick.option_id) : undefined;
  const childCount = party.childAges.length;
  const rooms = pick && option ? roomsFor(pick, option, party.adults, childCount) : null;
  const cheapest = options.reduce((a, b) => (b.price < a.price ? b : a));

  const set = (next: StageHotelPick | null) => {
    const copy = { ...picks };
    if (next) copy[stage] = next;
    else delete copy[stage];
    setPicks(copy);
  };
  const choose = (o: RoomOption) => set({ option_id: o.id, rooms: minRooms(o, party.adults, childCount) ?? 1 });
  const hotelLabel = (o: RoomOption) => [o.stars > 0 ? t("hotelStars", { name: o.name, stars: o.stars }) : o.name, o.room_name].filter(Boolean).join(" · ");
  const price = (o: RoomOption) => (o.price_period === "per_night" ? tr("pricePerNight", { price: money(o.price) }) : tr("pricePerStay", { price: money(o.price) })) + " · " + (o.pricing_mode === "per_person" ? tr("perPerson") : tr("perRoom"));

  const title = variant === "card" ? t("stageNights", { name, nights }) : t("optional");
  const subtitle = option ? hotelLabel(option) : variant === "card" ? t("noRooms") : t("optionalText");

  return (
    <div className={cn("rounded-image border", option ? (tone === "partner" ? "border-partner-600 bg-partner-100" : "border-primary-500 bg-primary-100/60") : "border-ink-100 bg-sand-50", variant === "stage" && "mt-3")} data-testid={`stage-hotel-${stage}`}>
      <div className="flex items-center gap-3 p-3">
        <BedDouble className="size-4 shrink-0 text-ink-500" aria-hidden />
        <div className="min-w-0 flex-1">
          <p id={`${id}-t`} className="text-sm font-semibold text-ink-900">{title}</p>
          <p id={`${id}-s`} className="text-xs text-ink-500">{subtitle}</p>
        </div>
        <Switch checked={Boolean(option)} onChange={(on) => (on ? choose(cheapest) : set(null))} label={t("toggle", { name })} describedBy={`${id}-s`} />
      </div>
      {option && pick && (
        <div className="flex flex-col gap-3 border-t border-primary-100 bg-white/60 p-3">
          <div className="flex flex-col gap-1">
            <label htmlFor={`${id}-hotel`} className="text-xs text-ink-700">{t("hotel")}</label>
            <SelectMenu id={`${id}-hotel`} value={option.id} searchable={false} onChange={(e) => choose(options.find((o) => o.id === Number(e.target.value))!)}>
              {options.map((o) => (
                <option key={o.id} value={o.id}>{hotelLabel(o)}</option>
              ))}
            </SelectMenu>
          </div>
          {rooms != null ? (
            <div className="flex items-center justify-between gap-3 rounded-image bg-white px-3 py-2">
              <span>
                <span className="block text-sm text-ink-900">{t("rooms")}</span>
                <span className="block text-xs text-ink-500">{t("roomsNeeded")}</span>
              </span>
              <QuantityStepper
                size="sm"
                value={rooms}
                min={minRooms(option, party.adults, childCount) ?? 1}
                max={Math.min(party.adults, option.max_quantity)}
                onChange={(v) => set({ ...pick, rooms: v })}
                label={t("roomsAria", { name })}
                decreaseLabel={t("fewer")}
                increaseLabel={t("more")}
              />
            </div>
          ) : (
            <p className="flex items-start gap-1.5 text-sm text-error" role="alert"><AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />{t("cannotFit")}</p>
          )}
          <p className="text-xs text-ink-500">{t("priceNote", { price: price(option) })}</p>
        </div>
      )}
    </div>
  );
}

/** "Hotel added" chip for a stage header. */
export function StageHotelBadge({ stage }: { stage: number }) {
  const t = useTranslations("stageHotels");
  const ctx = useStageHotels();
  if (!ctx?.picks[stage]) return null;
  return <Badge tone="info" icon={<BedDouble className="size-3.5" aria-hidden />}>{t("added")}</Badge>;
}

/** Booking card section: one row per stage that offers hotels. */
export function StageHotelsPicker({ options, stageNames, tone }: { options: RoomOption[]; stageNames: Record<number, string>; tone?: "partner" }) {
  const stages = [...new Set(options.map((o) => o.stage_position).filter((s): s is number => s != null))].sort((a, b) => a - b);
  return (
    <div className="flex flex-col gap-2" data-testid="stage-hotels">
      {stages.map((s) => {
        const stageOptions = options.filter((o) => o.stage_position === s);
        return <StageHotelControl key={s} stage={s} name={stageNames[s] ?? String(s)} nights={stageOptions[0].nights} options={stageOptions} variant="card" tone={tone} />;
      })}
    </div>
  );
}
