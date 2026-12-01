"use client";

import { controlClasses, Input } from "@/components/ui/Field";
import { QuantityStepper } from "@/components/ui/QuantityStepper";
import { addDays, cn, nightsBetween, parseISODate, toISODate } from "@/lib/utils";
import { ChevronDown } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { noon } from "./property";

/** Popover anchored under a field-looking button; closes on outside click and Escape. */
function PopoverField({ label, value, children, className, panelClassName }: { label: string; value: string; children: ReactNode; className?: string; panelClassName?: string }) {
  const t = useTranslations("search");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className={cn("relative flex flex-col gap-1", className)}>
      <span id={`${id}-label`} className="text-sm text-ink-700">{label}</span>
      <button
        ref={button}
        type="button"
        aria-labelledby={`${id}-label ${id}-value`}
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        onClick={() => setOpen((o) => !o)}
        className={cn(controlClasses, "flex h-12 items-center justify-between gap-2 text-start hover:border-ink-500")}
      >
        <span id={`${id}-value`} className="truncate">{value}</span>
        <ChevronDown className={cn("size-4 shrink-0 text-ink-700 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <div id={`${id}-panel`} role="group" aria-labelledby={`${id}-label`} className={cn("absolute start-0 top-full z-30 mt-2 flex w-full min-w-[300px] flex-col gap-4 rounded-card border border-ink-100 bg-white p-4 shadow-raised", panelClassName)}>
          {children}
          <button type="button" onClick={() => { setOpen(false); button.current?.focus(); }} className="self-end font-semibold text-primary-700 hover:underline">
            {t("done")}
          </button>
        </div>
      )}
    </div>
  );
}

/** "Check-in → check-out" field of the accommodation searches: shows "14–17 Nov 2026 · 3 nights", edits both dates. */
export function StayDatesField({
  checkIn,
  checkOut,
  min,
  minNights = 1,
  onChange,
  label,
  className,
}: {
  checkIn: string;
  checkOut: string;
  min?: string;
  minNights?: number;
  onChange: (checkIn: string, checkOut: string) => void;
  label?: string;
  className?: string;
}) {
  const t = useTranslations("accommodation");
  const format = useFormatter();
  const id = useId();
  const nights = checkIn && checkOut ? nightsBetween(checkIn, checkOut) : 0;
  const value =
    checkIn && checkOut && nights > 0
      ? `${format.dateTimeRange(noon(checkIn), noon(checkOut), { day: "numeric", month: "short", year: "numeric" })} · ${t("nights", { count: nights })}`
      : t("chooseDates");
  return (
    <PopoverField label={label ?? t("stayDates")} value={value} className={className}>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-in`} className="text-sm text-ink-700">{t("checkIn")}</label>
          <Input id={`${id}-in`} type="date" value={checkIn} min={min} onChange={(e) => {
            const v = e.target.value;
            if (!v) return;
            onChange(v, checkOut && checkOut > v ? checkOut : toISODate(addDays(parseISODate(v), minNights)));
          }} />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-out`} className="text-sm text-ink-700">{t("checkOut")}</label>
          <Input id={`${id}-out`} type="date" value={checkOut} min={checkIn || min} onChange={(e) => e.target.value && onChange(checkIn, e.target.value)} />
        </div>
      </div>
    </PopoverField>
  );
}

/** "Guests" field: "2 adults · 1 child", edited with steppers in a popover. */
export function GuestsField({
  adults,
  childCount,
  onChange,
  maxAdults = 16,
  maxChildren = 10,
  label,
  className,
}: {
  adults: number;
  childCount: number;
  onChange: (adults: number, children: number) => void;
  maxAdults?: number;
  maxChildren?: number;
  label?: string;
  className?: string;
}) {
  const t = useTranslations("accommodation");
  const tb = useTranslations("booking");
  return (
    <PopoverField label={label ?? t("guests")} value={t("guestsSummary", { adults, children: childCount })} className={className}>
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="font-medium text-ink-900">{tb("adults")}</p>
          <p className="text-sm text-ink-500">{tb("adultsHint")}</p>
        </div>
        <QuantityStepper value={adults} min={1} max={maxAdults} onChange={(v) => onChange(v, childCount)} label={tb("adults")} decreaseLabel={tb("decrease", { item: tb("adults") })} increaseLabel={tb("increase", { item: tb("adults") })} size="sm" />
      </div>
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="font-medium text-ink-900">{tb("children")}</p>
          <p className="text-sm text-ink-500">{tb("childrenHint")}</p>
        </div>
        <QuantityStepper value={childCount} min={0} max={maxChildren} onChange={(v) => onChange(adults, v)} label={tb("children")} decreaseLabel={tb("decrease", { item: tb("children") })} increaseLabel={tb("increase", { item: tb("children") })} size="sm" />
      </div>
    </PopoverField>
  );
}
