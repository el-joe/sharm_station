"use client";

import { addDays, cn, parseISODate, toISODate } from "@/lib/utils";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useState } from "react";

/** Monday-first grid of one month: leading blanks (null) then every day as "YYYY-MM-DD". */
function monthDays(year: number, month: number): (string | null)[] {
  const first = new Date(year, month, 1);
  const blanks = (first.getDay() + 6) % 7;
  const count = new Date(year, month + 1, 0).getDate();
  return [...Array<null>(blanks).fill(null), ...Array.from({ length: count }, (_, i) => toISODate(new Date(year, month, i + 1)))];
}

/**
 * Two-click date range calendar (check-in, then check-out). Shows two months from `sm` up, one below.
 * The range is only reported once both ends are picked.
 */
export function RangeCalendar({ start, end, min, minNights = 1, onChange }: { start: string; end: string; min?: string; minNights?: number; onChange: (start: string, end: string) => void }) {
  const t = useTranslations("search");
  const format = useFormatter();
  const locale = useLocale();
  const [anchor, setAnchor] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const base = parseISODate(start || min || toISODate(new Date()));
  const [view, setView] = useState({ y: base.getFullYear(), m: base.getMonth() });
  const minMonth = min ? parseISODate(min) : null;
  const canPrev = !minMonth || view.y > minMonth.getFullYear() || (view.y === minMonth.getFullYear() && view.m > minMonth.getMonth());
  const shift = (n: number) => setView(({ y, m }) => ({ y: y + Math.floor((m + n) / 12), m: (((m + n) % 12) + 12) % 12 }));

  const from = anchor ?? start;
  const to = anchor ? (hover && hover > anchor ? hover : "") : end;
  const weekdays = Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(locale, { weekday: "narrow" }).format(new Date(2024, 0, 1 + i)));

  const pick = (d: string) => {
    if (anchor && d >= toISODate(addDays(parseISODate(anchor), minNights))) {
      onChange(anchor, d);
      setAnchor(null);
    } else {
      setAnchor(d);
    }
  };

  return (
    <div className="flex flex-col gap-2" onMouseLeave={() => setHover(null)}>
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => shift(-1)} disabled={!canPrev} aria-label={t("prevMonth")} className="grid size-9 place-items-center rounded-full text-ink-700 hover:bg-ink-100 disabled:opacity-30 rtl:rotate-180">
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <button type="button" onClick={() => shift(1)} aria-label={t("nextMonth")} className="grid size-9 place-items-center rounded-full text-ink-700 hover:bg-ink-100 rtl:rotate-180">
          <ChevronRight className="size-5" aria-hidden />
        </button>
      </div>
      <div className="grid gap-6 sm:grid-cols-2">
        {[0, 1].map((offset) => {
          const y = view.y + Math.floor((view.m + offset) / 12);
          const m = (view.m + offset) % 12;
          return (
            <div key={offset} className={cn(offset === 1 && "max-sm:hidden")}>
              <p className="mb-2 text-center font-semibold text-ink-900">{format.dateTime(new Date(y, m, 1), { month: "long", year: "numeric" })}</p>
              <div className="grid grid-cols-7 text-center text-xs font-medium text-ink-500">
                {weekdays.map((w, i) => <span key={i} className="py-1">{w}</span>)}
              </div>
              <div className="grid grid-cols-7">
                {monthDays(y, m).map((d, i) => {
                  if (!d) return <span key={i} />;
                  const disabled = !!min && d < min;
                  const edge = d === from || d === to;
                  const inside = !!from && !!to && d > from && d < to;
                  return (
                    <button
                      key={d}
                      type="button"
                      disabled={disabled}
                      aria-pressed={edge}
                      aria-label={format.dateTime(parseISODate(d), { dateStyle: "full" })}
                      onClick={() => pick(d)}
                      onMouseEnter={() => setHover(d)}
                      className={cn(
                        "h-10 text-sm tabular-nums transition-colors disabled:cursor-not-allowed disabled:text-ink-300",
                        inside && "bg-brand-100 text-ink-900",
                        edge ? "rounded-full bg-brand-500 font-semibold text-brand-navy-900" : !disabled && !inside && "rounded-full hover:bg-ink-100",
                      )}
                    >
                      {parseISODate(d).getDate()}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
