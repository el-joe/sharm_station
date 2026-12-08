"use client";

import { noon } from "@/components/accommodation/property";
import { RangeCalendar } from "@/components/ui/RangeCalendar";
import { nightsBetween } from "@/lib/utils";
import { CalendarDays } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";

/** Hero "Check-in & check-out" field: one button showing the stay, opening a range calendar (styled like TravellersPicker). */
export function HeroDateRange({ label, placeholder, checkIn, checkOut, min, onChange }: { label: string; placeholder: string; checkIn: string; checkOut: string; min?: string; onChange: (checkIn: string, checkOut: string) => void }) {
  const t = useTranslations("search");
  const ta = useTranslations("accommodation");
  const format = useFormatter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const nights = checkIn && checkOut ? nightsBetween(checkIn, checkOut) : 0;
  const summary = nights > 0 ? `${format.dateTimeRange(noon(checkIn), noon(checkOut), { day: "numeric", month: "short" })} · ${ta("nights", { count: nights })}` : placeholder;

  return (
    <div ref={ref} className="relative flex min-w-0 flex-col gap-1.5">
      <span id={`${id}-label`} className="text-xs font-medium uppercase tracking-[0.06em] text-ink-500">{label}</span>
      <button
        type="button"
        aria-labelledby={`${id}-label ${id}-value`}
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        onClick={() => setOpen((o) => !o)}
        className="flex h-14 w-full items-center gap-3 rounded-image border border-ink-300 bg-ink-100 px-4 text-start hover:border-ink-500"
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-100 text-brand-700">
          <CalendarDays className="size-4" aria-hidden />
        </span>
        <span id={`${id}-value`} className="flex-1 truncate text-base text-ink-900">{summary}</span>
      </button>
      {open && (
        <div id={`${id}-panel`} role="group" aria-labelledby={`${id}-label`} className="absolute start-0 top-full z-30 mt-2 flex w-full flex-col gap-4 rounded-card border border-ink-100 bg-white p-4 shadow-raised sm:w-[600px]">
          <RangeCalendar start={checkIn} end={checkOut} min={min} onChange={onChange} />
          <button type="button" onClick={() => setOpen(false)} className="self-end font-semibold text-primary-700 hover:underline">{t("done")}</button>
        </div>
      )}
    </div>
  );
}
