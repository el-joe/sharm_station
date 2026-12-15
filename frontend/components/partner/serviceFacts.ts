import type { PartnerBookingDetail } from "@/lib/api/types";
import { useFormatter, useTranslations } from "next-intl";

/** "2026-12-22 10:00" (local pick-up time) as a readable date and time. */
export function usePickupTime() {
  const format = useFormatter();
  return (value: string) => {
    const [y, m, d, h, min] = value.split(/[- :T]/).map(Number);
    // The time is the one on the spot: formatted as UTC so no time zone moves it.
    return format.dateTime(new Date(Date.UTC(y, m - 1, d, h, min)), { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "UTC" });
  };
}

/** What was booked and how it runs, without any price: shown on the booking and on both vouchers. */
export function useServiceFacts(b: PartnerBookingDetail): { label: string; value: string }[] {
  const t = useTranslations("partnerPanel.facts");
  const tb = useTranslations("booking");
  const time = usePickupTime();
  const tr = b.transfer;
  const rows: [string, string | null | undefined][] = [
    [t("bookingType"), b.booking_type && !tr ? tb(b.booking_type) : null],
    [t("from"), tr?.from],
    [t("to"), tr?.destination.name],
    [t("pickup"), tr && time(tr.pickup_at)],
    [t("return"), tr?.return_at && time(tr.return_at)],
    [t("vehicle"), tr?.vehicle],
    [t("passengers"), tr && String(tr.passengers)],
    [t("luggage"), tr?.luggage ? String(tr.luggage) : null],
    [t("flight"), tr?.flight_number],
    [t("pickupHotel"), b.pickup_hotel],
    [t("included"), b.items.map((i) => `${i.quantity} × ${i.name}`).join(", ") || null],
    [t("requests"), b.requests],
  ];
  return rows.flatMap(([label, value]) => (value ? [{ label, value }] : []));
}
