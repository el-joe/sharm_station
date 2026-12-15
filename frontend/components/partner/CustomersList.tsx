"use client";

import type { PartnerBookingDetail, PartnerCustomer } from "@/lib/api/types";
import { BedDouble, UsersRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { CountryLabel } from "./shared";

/** Customers grouped by the room they sleep in (rooming list); one group without a room for everything else. */
export function customerGroups(b: Pick<PartnerBookingDetail, "travellers" | "rooms">): { room: PartnerBookingDetail["rooms"][number] | null; customers: PartnerCustomer[] }[] {
  // Package hotels are chosen per stage, so a customer can be in several rooms: list those once, ungrouped.
  const byRoom = b.rooms.every((r) => r.stage_position == null) ? b.rooms.map((room) => ({ room, customers: b.travellers.filter((c) => c.id != null && room.traveler_ids?.includes(c.id)) })) : [];
  const seated = new Set(byRoom.flatMap((g) => g.customers.map((c) => c.id)));
  const rest = b.travellers.filter((c) => c.id == null || !seated.has(c.id));
  return [...byRoom.filter((g) => g.customers.length), ...(rest.length ? [{ room: null, customers: rest }] : [])];
}

/** Every customer of a partner booking with their nationality, passport and contact. */
export function CustomersList({ booking }: { booking: Pick<PartnerBookingDetail, "travellers" | "rooms"> }) {
  const t = useTranslations("partnerPanel.newBooking.customers");
  const tr = useTranslations("bookingRooms");
  const td = useTranslations("partnerPanel.detail");
  if (!booking.travellers.length) return null;
  return (
    <section className="rounded-card border border-ink-100 bg-white p-5 shadow-card" aria-labelledby="customers-title" data-testid="customers-list">
      <h2 id="customers-title" className="flex items-center gap-2 text-h4 text-ink-900">
        <UsersRound className="size-5 text-partner-600" aria-hidden />
        {t("title", { count: booking.travellers.length })}
      </h2>
      <div className="mt-4 flex flex-col gap-4">
        {customerGroups(booking).map((g, i) => (
          <div key={i}>
            {g.room && (
              <h3 className="flex flex-wrap items-center justify-between gap-2 rounded-control bg-sand-50 px-3 py-2 text-sm font-bold text-ink-900">
                <span className="inline-flex items-center gap-2">
                  <BedDouble className="size-4 shrink-0 text-partner-600" aria-hidden />
                  {tr("room", { n: i + 1, name: [g.room.name, g.room.number].filter(Boolean).join(" ") })}
                </span>
                {g.room.meal_plan && <span className="text-xs font-semibold text-success">{g.room.meal_plan.name}</span>}
              </h3>
            )}
            <ul className="divide-y divide-ink-100">
              {g.customers.map((c, j) => (
                <li key={c.id ?? j} className="grid gap-x-4 gap-y-0.5 py-2.5 text-sm sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1.3fr)]">
                  <span className="font-semibold text-ink-900">
                    {c.first_name} {c.last_name}
                    <span className="block text-xs font-normal text-ink-500">{c.type === "child" ? td("child", { age: c.age ?? "?" }) : td("adult")}</span>
                  </span>
                  <span className="text-ink-700">
                    {c.nationality && <CountryLabel code={c.nationality} />}
                    {c.passport_number && <span className="block text-xs">{t("passportNo", { number: c.passport_number })}</span>}
                  </span>
                  <span className="break-words text-ink-700">
                    {c.phone}
                    {c.email && <span className="block text-xs">{c.email}</span>}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
