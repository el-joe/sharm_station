"use client";

import { Link } from "@/i18n/navigation";
import type { RoomSummary } from "@/lib/api/types";
import { Price } from "@/lib/currency";
import { cn } from "@/lib/utils";
import { ArrowRight, BedDouble, CheckCircle2, ChevronDown, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { stayPrice } from "./property";

const FIRST = 4;

/** "2 adults + 1 child" for a room's capacity. */
export function useSleepsText() {
  const t = useTranslations("room");
  return (room: RoomSummary) => (room.max_children > 0 ? t("adultsChildren", { adults: room.max_adults, children: room.max_children }) : t("adults", { count: room.max_adults }));
}

/**
 * Collapsible, read-only "Room types & prices" list of a property card (Figma PropertyCard 2073:36039): a table on
 * desktop, stacked room rows below lg. The listing selects a property only: rooms are chosen in the property's
 * availability table (`chooseHref`), so rows show a status instead of a Select button. Rooms that cannot be booked
 * for the search are greyed with the reason.
 */
export function PropertyRoomsTable({ rooms, nights, guests, chooseHref }: { rooms: RoomSummary[]; nights?: number; guests: number; chooseHref: { pathname: string; query: Record<string, string>; hash: string } }) {
  const t = useTranslations("property");
  const tr = useTranslations("room");
  const sleeps = useSleepsText();
  const id = useId();
  const [open, setOpen] = useState(true);
  const [all, setAll] = useState(false);
  const shown = all ? rooms : rooms.slice(0, FIRST);
  const reason = (r: RoomSummary) => tr(`unavailable.${r.unavailable_reason ?? "booked"}`);
  const beds = (r: RoomSummary) => [r.bed_label, r.size_m2 ? `${r.size_m2} m²` : null].filter(Boolean).join(" · ");
  const subtitle = (r: RoomSummary) => r.type_label.replace(/, /g, " · ");
  const status = (r: RoomSummary) =>
    r.available === false ? (
      <span className="text-sm text-ink-500">{t("unavailable")}</span>
    ) : (
      <span className="inline-flex items-center gap-1 text-sm font-medium text-success"><CheckCircle2 className="size-4 shrink-0" aria-hidden />{t("available")}</span>
    );

  return (
    <div className="mt-4">
      <button type="button" className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-ink-900" aria-expanded={open} aria-controls={`${id}-rooms`} onClick={() => setOpen((v) => !v)}>
        {t("roomTypes")}
        <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      <div id={`${id}-rooms`} hidden={!open}>
        {/* Desktop: table */}
        <div className="mt-2 hidden overflow-hidden rounded-image border border-ink-100 lg:block">
          <table className="w-full text-sm">
            <caption className="sr-only">{t("roomTypes")}</caption>
            <thead className="bg-sand-50 text-start text-xs font-medium text-ink-700">
              <tr>
                <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("colRoomType")}</th>
                <th scope="col" className="px-3 py-2.5 text-start font-medium">{t("colSleeps")}</th>
                <th scope="col" className="px-3 py-2.5 text-start font-medium">{t("colBeds")}</th>
                <th scope="col" className="px-3 py-2.5 text-end font-medium">{t("colPerNight")}</th>
                {nights ? <th scope="col" className="px-3 py-2.5 text-end font-medium">{t("colNights", { count: nights })}</th> : null}
                <th scope="col" className="px-4 py-2.5 text-end font-medium">{t("colStatus")}</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => {
                const off = r.available === false;
                return (
                  <tr key={r.id} className={cn("border-t border-ink-100", off && "bg-sand-50")} data-available={off ? "false" : "true"} data-testid="property-room">
                    <th scope="row" className="px-4 py-3 text-start font-normal">
                      <span className={cn("block font-semibold", off ? "text-ink-500" : "text-ink-900")}>{r.name}</span>
                      {off ? (
                        <span className="block text-sm text-error" data-testid="unavailable-reason">{reason(r)}</span>
                      ) : (
                        <span className="block text-sm text-ink-700">{subtitle(r)}</span>
                      )}
                    </th>
                    <td className={cn("px-3 py-3", off ? "text-ink-500" : "text-ink-700")}>
                      <span className="inline-flex items-center gap-1.5"><Users className="size-4 shrink-0" aria-hidden />{sleeps(r)}</span>
                    </td>
                    <td className={cn("px-3 py-3", off ? "text-ink-500" : "text-ink-700")}>
                      <span className="inline-flex items-center gap-1.5"><BedDouble className="size-4 shrink-0" aria-hidden />{beds(r)}</span>
                    </td>
                    <td className="px-3 py-3 text-end">
                      <Price amount={r.price_per_night} className={cn("text-base font-semibold", off ? "text-ink-500" : "text-ink-900")} />
                      {r.pricing_mode === "per_person" && <span className="block text-xs text-ink-500">{t("perPerson")}</span>}
                    </td>
                    {nights ? (
                      <td className="px-3 py-3 text-end text-ink-700">{off ? <><span aria-hidden>—</span><span className="sr-only">{t("notBookable")}</span></> : <Price amount={stayPrice(r, nights, guests)} />}</td>
                    ) : null}
                    <td className="px-4 py-3 text-end">{status(r)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile: stacked rows */}
        <ul className="mt-2 flex flex-col divide-y divide-ink-100 rounded-image border border-ink-100 lg:hidden">
          {shown.map((r) => {
            const off = r.available === false;
            return (
              <li key={r.id} className={cn("flex items-center justify-between gap-3 p-3", off && "bg-sand-50")} data-available={off ? "false" : "true"} data-testid="property-room">
                <div className="min-w-0">
                  <p className={cn("font-semibold", off ? "text-ink-500" : "text-ink-900")}>{r.name}</p>
                  <p className={cn("mt-0.5 inline-flex items-center gap-1.5 text-sm", off ? "text-ink-500" : "text-ink-700")}><Users className="size-4 shrink-0" aria-hidden />{sleeps(r)}</p>
                  {off ? (
                    <p className="text-sm text-error" data-testid="unavailable-reason">{reason(r)}</p>
                  ) : (
                    <p className="text-sm text-ink-700">
                      <Price amount={nights ? stayPrice(r, nights, guests) : r.price_per_night} className="font-semibold text-ink-900" /> {nights ? t("forNights", { count: nights }) : r.pricing_mode === "per_person" ? t("perPersonNight") : tr("perNight")}
                    </p>
                  )}
                </div>
                <div className="shrink-0">{status(r)}</div>
              </li>
            );
          })}
        </ul>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-700">
          <p>{t("showing", { shown: shown.length, total: rooms.length })}</p>
          <div className="flex flex-wrap items-center gap-x-4">
          {rooms.length > FIRST && (
            <button type="button" className="min-h-11 text-sm font-semibold text-primary-700 underline underline-offset-2" aria-expanded={all} onClick={() => setAll((v) => !v)}>
              {all ? t("showFewer") : t("seeAll", { count: rooms.length })}
            </button>
          )}
            <Link href={chooseHref} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary-700 underline underline-offset-2" data-testid="choose-rooms">
              {t("chooseRooms")}<ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
