"use client";

import { PropertyStars } from "@/components/accommodation/PropertyCard";
import { MealPlanSelect } from "@/components/accommodation/MealPlanSelect";
import { MultiRoomPlanner } from "@/components/accommodation/MultiRoomPlanner";
import { tileFromPrice } from "@/components/accommodation/property";
import { ReviewScore } from "@/components/accommodation/ReviewScore";
import { useMultiRoomStay, useRoomCombinations, type MultiRoomStay } from "@/components/accommodation/useMultiRoomStay";
import { RoomsPicker, useRoomChoice } from "@/components/partner/new/RoomsPicker";
import { AppImage } from "@/components/ui/AppImage";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { QuantityStepper } from "@/components/ui/QuantityStepper";
import { SelectMenu } from "@/components/ui/SelectMenu";
import { api } from "@/lib/api/client";
import type { Locale, PropertySummary, RoomAllocation, RoomOptionSelection, RoomSummary } from "@/lib/api/types";
import { Price } from "@/lib/currency";
import type { HotelStage } from "@/lib/hotel-stages";
import { useNationalityCode } from "@/lib/nationality";
import { addDays, cn, parseISODate, toISODate } from "@/lib/utils";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { AlertCircle, BedDouble, CalendarDays, Check, Hotel, Users } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useState, type ReactNode } from "react";

/** The "best combinations" search joins rooms for up to 10 guests (backend RoomCombinationService). */
const COMBINATIONS_MAX = 10;

/** Rooms chosen for one stage, with who sleeps in them. */
interface StageRooms {
  hotel: string;
  rooms: (RoomAllocation & { name: string })[];
  clear: () => void;
}

interface Party {
  adults: number;
  childAges: (number | null)[];
  /** Empty: no valid travel date yet. */
  date: string;
}

interface StageHotelsContext {
  stays: Record<number, StageRooms>;
  setStay: (position: number, rooms: StageRooms | null) => void;
  /** Stages whose destination has no hotel: the booking card leaves them out. */
  noHotels: Record<number, boolean>;
  setNoHotels: (position: number, none: boolean) => void;
  party: Party | null;
  setParty: (party: Party) => void;
}

const Ctx = createContext<StageHotelsContext | null>(null);

/** Shares the date and party of the booking card with the hotels section, and the rooms chosen there with the card. */
export function StageHotelsProvider({ children }: { children: ReactNode }) {
  const [stays, setStays] = useState<Record<number, StageRooms>>({});
  const [party, setParty] = useState<Party | null>(null);
  const setStay = useCallback((position: number, rooms: StageRooms | null) => {
    setStays((all) => {
      const rest = Object.fromEntries(Object.entries(all).filter(([key]) => Number(key) !== position));
      return rooms ? { ...rest, [position]: rooms } : rest;
    });
  }, []);
  const [noHotels, setNone] = useState<Record<number, boolean>>({});
  const setNoHotels = useCallback((position: number, none: boolean) => setNone((all) => ({ ...all, [position]: none })), []);
  return <Ctx.Provider value={{ stays, setStay, noHotels, setNoHotels, party, setParty }}>{children}</Ctx.Provider>;
}

export function useStageHotels() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("StageHotelsProvider is missing");
  return ctx;
}

/** Chosen rooms -> room_options[] of the quote / booking, with the name shown at checkout. */
export function stageHotelsPayload(stays: Record<number, StageRooms>): (RoomOptionSelection & { name: string })[] {
  return Object.entries(stays).flatMap(([position, s]) => s.rooms.map((r) => ({ ...r, stage_position: Number(position), name: `${s.hotel} · ${r.name}` })));
}

/** Every hotel of the trip's destination(s) with its rooms, chosen as on the accommodation pages (Penpot "Trip and package hotels"). */
export function DestinationHotels({ stages, tone = "site", nationality, initial }: { stages: HotelStage[]; tone?: "site" | "partner"; /** Partner panel: the client's nationality. */ nationality?: string; /** Back from a later step: the rooms already chosen. */ initial?: RoomOptionSelection[] }) {
  return (
    <div className="flex flex-col gap-8">
      {stages.map((stage, i) => (
        <StageHotelList
          key={stage.position}
          stage={stage}
          number={stage.position > 0 ? i + 1 : null}
          tone={tone}
          nationality={nationality}
          initial={(initial ?? []).flatMap((r) => (r.room_id && (r.stage_position ?? 0) === stage.position ? [{ ...r, room_id: r.room_id, extra_beds: r.extra_beds ?? 0, cots: r.cots ?? 0 }] : []))}
        />
      ))}
    </div>
  );
}

function StageHotelList({ stage, number, tone, nationality: clientNationality, initial }: { stage: HotelStage; number: number | null; tone: "site" | "partner"; nationality?: string; initial: RoomAllocation[] }) {
  const t = useTranslations("stageHotels");
  const tc = useTranslations("checkout");
  const format = useFormatter();
  const locale = useLocale() as Locale;
  const visitorNationality = useNationalityCode();
  const nationality = clientNationality ?? visitorNationality;
  const { party, setStay, setNoHotels } = useStageHotels();
  const date = party?.date ?? "";
  const checkIn = date ? toISODate(addDays(parseISODate(date), stage.offset)) : "";
  const checkOut = date ? toISODate(addDays(parseISODate(date), stage.offset + stage.nights)) : "";

  const query = useQuery({
    queryKey: ["destination-hotels", stage.slug, checkIn, checkOut, locale, nationality],
    queryFn: async ({ signal }) => {
      const all: PropertySummary[] = [];
      for (let page = 1, last = 1; page <= last; page++) {
        const res = await api.properties({ destination: stage.slug, check_in: checkIn, check_out: checkOut, per_page: 24, page }, { locale, nationality, signal });
        all.push(...res.data);
        last = res.meta.last_page;
      }
      return all;
    },
    enabled: Boolean(checkIn),
    placeholderData: keepPreviousData,
  });
  const hotels = useMemo(() => query.data ?? [], [query.data]);
  const rooms = useMemo(() => hotels.flatMap((h) => h.rooms), [hotels]);
  const adults = party?.adults ?? 2;
  const childAges = party?.childAges ?? [];
  const stay = useMultiRoomStay({ rooms, adults, childAges, initial });
  const chosen = hotels.find((h) => h.rooms.some((r) => r.id === stay.picked[0]?.room_id));

  // The booking card lives in another part of the page: it gets a copy of the rooms.
  const copy = chosen ? JSON.stringify({ hotel: chosen.name, rooms: stay.allocation.map((a, i) => ({ ...a, name: stay.boardRooms[i].name })) }) : "";
  const { reset } = stay;
  useEffect(() => {
    setStay(stage.position, copy ? { ...(JSON.parse(copy) as Omit<StageRooms, "clear">), clear: reset } : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only calls state setters, a new one per render changes nothing
  }, [copy, stage.position, setStay]);
  const none = query.data?.length === 0;
  useEffect(() => setNoHotels(stage.position, none), [none, stage.position, setNoHotels]);

  const day = (iso: string, year = false) => format.dateTime(parseISODate(iso), { day: "numeric", month: "short", ...(year ? { year: "numeric" } : {}) });
  const stayText = checkIn ? `${day(checkIn)} – ${day(checkOut, true)} · ${t("nights", { count: stage.nights })}` : t("nights", { count: stage.nights });
  const partyText = tc("party", { adults, children: childAges.length });

  return (
    <section id={`hotels-${stage.position}`} aria-label={t("in", { name: stage.name })} className="flex scroll-mt-44 flex-col gap-4" data-testid={`stage-hotels-${stage.position}`}>
      {number != null ? (
        <div className="flex gap-3">
          <span className={cn("grid size-8 shrink-0 place-items-center rounded-full text-sm font-semibold text-white", tone === "partner" ? "bg-partner-600" : "bg-primary-700")} aria-hidden>{number}</span>
          <div>
            <h3 className="font-display text-[22px] font-semibold leading-8 text-ink-900">{stage.name}</h3>
            <p className="text-sm text-ink-700">{stayText} · {partyText}</p>
          </div>
        </div>
      ) : date ? (
        <div className="flex flex-col gap-2 rounded-image bg-sand-50 px-4 py-3.5 sm:flex-row sm:items-center sm:gap-8">
          <p className="flex items-center gap-2.5 text-[15px] font-semibold text-ink-900"><CalendarDays className="size-5 shrink-0 text-primary-700" aria-hidden />{stayText}</p>
          <p className="flex flex-1 items-center gap-2.5 text-sm text-ink-700"><Users className="size-5 shrink-0 text-primary-700" aria-hidden />{partyText}</p>
          {tone === "site" && <a href="#book" className="inline-flex min-h-8 items-center self-start text-sm font-semibold text-primary-700 underline underline-offset-2">{t("changeStay")}</a>}
        </div>
      ) : null}

      {party && !date ? (
        <p className="flex items-center gap-3 rounded-image bg-warning-100 px-4 py-4 text-sm font-semibold text-ink-900" role="status"><CalendarDays className="size-5 shrink-0" aria-hidden />{t("dateFirst")}</p>
      ) : query.isError ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-image bg-error-100 px-4 py-4 text-sm" role="alert">
          <AlertCircle className="size-5 shrink-0 text-error" aria-hidden />
          <span className="flex-1 font-semibold text-error">{t("loadError")}</span>
          <button type="button" onClick={() => query.refetch()} className="font-semibold text-primary-700 underline underline-offset-2">{t("retry")}</button>
        </div>
      ) : !query.data ? (
        <div className="h-[76px] animate-pulse rounded-card bg-ink-100" aria-busy="true" />
      ) : none ? (
        <p className="flex items-center gap-3 rounded-image bg-sand-50 px-4 py-4 text-sm text-ink-700"><Hotel className="size-5 shrink-0 text-ink-500" aria-hidden />{t("none", { name: stage.name })}</p>
      ) : (
        <div className={cn("transition-opacity", query.isPlaceholderData && "opacity-60")}>
          <HotelAndRooms hotels={hotels} stay={stay} chosen={chosen} dates={{ checkIn, checkOut, nights: stage.nights }} adults={adults} childAges={childAges} nationality={nationality} tone={tone} summary={`${stayText} · ${partyText}`} />
        </div>
      )}
    </section>
  );
}

function HotelThumb({ hotel, className }: { hotel: PropertySummary; className: string }) {
  return <span className={cn("relative shrink-0 overflow-hidden rounded-control bg-ink-100", className)}><AppImage src={hotel.image.url} alt="" fill sizes="56px" className="object-cover" /></span>;
}

const soldOut = (h: PropertySummary) => !h.rooms.some((r) => r.available !== false);

/** Hotel dropdown of one stage; choosing a hotel opens its rooms in a modal, the page lists only the chosen ones (Penpot "v3 Room modal"). */
function HotelAndRooms({
  hotels,
  stay,
  chosen,
  dates,
  adults,
  childAges,
  nationality,
  tone,
  summary,
}: {
  hotels: PropertySummary[];
  stay: MultiRoomStay;
  /** Hotel of the rooms already chosen. */
  chosen?: PropertySummary;
  dates: { checkIn: string; checkOut: string; nights: number };
  adults: number;
  childAges: (number | null)[];
  nationality: string | null;
  tone: "site" | "partner";
  /** Dates and party, shown in the modal. */
  summary: string;
}) {
  const t = useTranslations("stageHotels");
  const tp = useTranslations("partnerPanel.newBooking.configure.rooms");
  const tr = useTranslations("room");
  const ta = useTranslations("availability");
  const tb = useTranslations("booking");
  const tm = useTranslations("multiRoom");
  const id = useId();
  const [slug, setSlug] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const hotel = slug == null ? chosen : hotels.find((h) => h.slug === slug);
  const rooms = hotel?.rooms ?? [];
  const partner = tone === "partner";
  const guests = adults + childAges.length;
  const ages = childAges.filter((a): a is number => a != null);
  const agesOk = ages.length === childAges.length;
  const free = rooms.filter((r) => r.available !== false);
  // One room takes the whole party: no need for suggestions of several rooms.
  const suggest = guests <= COMBINATIONS_MAX && free.length > 0 && stay.picked.length === 0 && !free.some((r) => r.max_adults >= adults && r.max_children >= childAges.length && r.max_total >= guests);
  const combos = useRoomCombinations({ building: hotel?.slug ?? "", checkIn: dates.checkIn, checkOut: dates.checkOut, adults, childAges: ages, nationality, enabled: open && suggest && agesOk });
  const { setPlan, setCount, infoOf } = useRoomChoice({ stay, nights: dates.nights, adults, childCount: childAges.length });
  const fullName = (r: RoomSummary) => [r.name, r.number].filter(Boolean).join(" · ");
  const fromPrice = (h: PropertySummary) => tileFromPrice(h.rooms.map((r) => (r.stay_price != null ? { ...r, price_per_night: r.stay_price / dates.nights } : r)), h.from_price);

  return (
    <div className="@container flex flex-col gap-4" data-testid="destination-hotel" data-chosen={stay.picked.length > 0}>
      <div className="flex flex-col gap-3 @lg:flex-row @lg:items-end">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <label htmlFor={`${id}-hotel`} className="text-[13px] font-semibold text-ink-700">{t("hotelLabel")}</label>
          <SelectMenu
            id={`${id}-hotel`}
            appearance="outline"
            className="h-[60px] gap-3 ps-2.5 text-base"
            searchable
            searchPlaceholder={t("searchHotel")}
            leading={hotel ? <HotelThumb hotel={hotel} className="block size-10" /> : <Hotel className="mx-1.5" aria-hidden />}
            value={hotel?.slug ?? ""}
            onChange={(e) => {
              const next = e.target.value;
              if (next !== (hotel?.slug ?? "")) stay.reset();
              setSlug(next);
              setOpen(next !== "");
            }}
            renderOption={({ value, label }) => {
              const h = hotels.find((x) => x.slug === value);
              if (!h) return label;
              const from = fromPrice(h);
              return (
                <span className="flex items-center gap-3 font-normal">
                  <HotelThumb hotel={h} className="size-14" />
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-[15px] font-semibold leading-tight text-ink-900">{h.name}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-ink-700"><PropertyStars stars={h.stars} />{h.address || h.location}</span>
                  </span>
                  {soldOut(h) ? (
                    <span className="shrink-0 text-xs font-semibold text-error">{t("soldOut")}</span>
                  ) : from ? (
                    <span className="shrink-0 text-end text-[11px] text-ink-500">
                      {t("from")} <Price amount={from.amount} className={cn("block text-base font-bold", partner ? "text-partner-600" : "text-cta-600")} />
                      {from.perPerson ? ta("perPersonNight") : tr("perNight")}
                    </span>
                  ) : null}
                </span>
              );
            }}
          >
            <option value="" hidden={!hotel}>{hotel ? t("noHotel") : t("choose")}</option>
            {hotels.map((h) => <option key={h.slug} value={h.slug} disabled={soldOut(h)}>{h.name}</option>)}
          </SelectMenu>
        </div>
        {hotel && (
          <Button variant={partner ? "partner" : "primary"} onClick={() => setOpen(true)} className="h-[60px]" icon={<BedDouble className="size-[18px]" aria-hidden />}>
            {stay.picked.length ? t("changeRooms") : t("chooseRooms")}
          </Button>
        )}
      </div>

      {hotel && (
        <BottomSheet
          open={open}
          onClose={() => setOpen(false)}
          closeLabel={tb("close")}
          className="sm:inset-0 sm:m-auto sm:h-fit sm:max-h-[88dvh] sm:max-w-[800px] sm:rounded-card sm:open:animate-fade-in sm:[&>div:first-child]:hidden sm:[&>div:nth-child(2)]:pt-3"
          title={
            <span className="flex items-center gap-3">
              <HotelThumb hotel={hotel} className="size-[52px]" />
              <span className="min-w-0">
                <span className="block text-xl leading-tight sm:text-[22px]">{hotel.name}</span>
                <span className="block font-sans text-[13px] font-normal text-ink-700">{summary}</span>
              </span>
            </span>
          }
          footer={
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0 text-sm" role="status">
                <p className="font-semibold text-ink-900">{stay.picked.length ? t("roomsChosen", { count: stay.picked.length }) : t("noRoom")}</p>
                {stay.picked.length > 0 && (stay.clientErrors.length ? <p className="text-[13px] font-semibold text-error">{t("needBeds")}</p> : <p className="text-[13px] font-semibold text-success">{tm("boardOk")}</p>)}
              </div>
              <Button variant={partner ? "partner" : "cta"} onClick={() => setOpen(false)} className="min-w-[120px]">{t("done")}</Button>
            </div>
          }
        >
          <div className="flex flex-col gap-4">
            <MultiRoomPlanner
              stay={{ ...stay, boardRooms: [] }}
              combos={combos}
              agesOk={agesOk}
              nights={dates.nights}
              tone={tone}
              idPrefix={`${id}-modal`}
              showCombinations={suggest}
              roomPicker={<RoomsPicker rooms={rooms} stay={stay} nights={dates.nights} adults={adults} childCount={childAges.length} tone={tone} />}
            />
          </div>
        </BottomSheet>
      )}

      {hotel && (
        <>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px]">
            {hotel.google?.rating != null && <ReviewScore rating={hotel.google.rating} total={hotel.google.total} align="start" />}
            {hotel.free_cancellation_hours != null && <span className="inline-flex items-center gap-1.5 font-semibold text-success"><Check className="size-3.5" aria-hidden />{tr("freeCancellation")}</span>}
          </div>
          {/* Not behind the modal: a half-finished choice there would open "Who sleeps where". */}
          {!open && (
            <MultiRoomPlanner
              stay={stay}
              combos={combos}
              agesOk={agesOk}
              nights={dates.nights}
              tone={tone}
              idPrefix={id}
              showCombinations={false}
              foldBoard
              roomPicker={
                <ul className="flex flex-col gap-3 empty:hidden" aria-label={t("rooms")}>
                  {rooms.flatMap((r) => {
                    const { count, max, plan, nightly, perPerson } = infoOf(r);
                    if (!count) return [];
                    return [
                      <li key={r.id} className={cn("flex flex-wrap items-center gap-3 rounded-image border bg-white p-3 ring-1", partner ? "border-partner-600 ring-partner-600" : "border-primary-700 ring-primary-700")} data-testid="chosen-room">
                        <span className="relative size-16 shrink-0 overflow-hidden rounded-control bg-ink-100"><AppImage src={r.image.url} alt="" fill sizes="64px" className="object-cover" /></span>
                        <div className="min-w-0 flex-1">
                          <h4 className="text-[15px] font-bold leading-snug text-ink-900">{fullName(r)}</h4>
                          <p className="text-xs text-ink-700">{tp("capacity", { adults: r.max_adults, children: r.max_children })}</p>
                        </div>
                        <p className="text-end text-xs text-ink-500 @2xl:order-2">
                          <Price amount={nightly} className={cn("block text-xl font-bold", partner ? "text-partner-600" : "text-cta-600")} />
                          {perPerson ? ta("perPersonNight") : tr("perNight")}
                        </p>
                        <div className="flex w-full items-center justify-between gap-3 @2xl:contents">
                          {plan && <MealPlanSelect room={r} value={plan.id} onChange={(plan_id) => setPlan(r, plan_id)} roomName={r.name} className="min-w-0 flex-1 @2xl:order-1 @2xl:w-[230px] @2xl:flex-none" />}
                          <div className="@2xl:order-3">
                            <QuantityStepper size="sm" value={count} min={0} max={max} onChange={(n) => setCount(r, n)} label={ta("quantityLabel", { name: r.name })} decreaseLabel={tb("decrease", { item: r.name })} increaseLabel={tb("increase", { item: r.name })} />
                          </div>
                        </div>
                      </li>,
                    ];
                  })}
                </ul>
              }
            />
          )}
        </>
      )}
    </div>
  );
}

/** Booking card section: the hotel chosen for each stage, with links to the hotels section of the page. */
export function StageHotelsSummary({ stages, onChoose }: { stages: HotelStage[]; onChoose: (position: number) => void }) {
  const t = useTranslations("stageHotels");
  const { stays } = useStageHotels();
  const link = "min-h-8 text-[13px] font-semibold underline underline-offset-2";
  return (
    <ul className="flex flex-col gap-2.5" data-testid="stage-hotels-summary">
      {stages.map((s) => {
        const stay = stays[s.position];
        const counts = new Map<string, number>();
        for (const r of stay?.rooms ?? []) counts.set(r.name, (counts.get(r.name) ?? 0) + 1);
        return (
          <li key={s.position} className={cn("flex gap-2.5 rounded-image border p-3.5", stay ? "border-primary-500 bg-primary-100" : "border-ink-300 bg-sand-50")}>
            <Hotel className="mt-0.5 size-[18px] shrink-0 text-primary-700" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-ink-900">{t("stageNights", { name: s.name, nights: s.nights })}</p>
              <p className="text-[13px] text-ink-700">{stay ? stay.hotel : t("noHotel")}</p>
              {[...counts].map(([name, count]) => <p key={name} className="text-[13px] text-ink-700">{count} × {name}</p>)}
              <p className="mt-1 flex gap-4">
                <button type="button" className={cn(link, "text-primary-700")} onClick={() => onChoose(s.position)} aria-label={`${stay ? t("change") : t("choose")}: ${s.name}`}>{stay ? t("change") : t("choose")}</button>
                {stay && <button type="button" className={cn(link, "text-error")} onClick={stay.clear} aria-label={`${t("remove")}: ${stay.hotel}`}>{t("remove")}</button>}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
