"use client";

import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

/** Full years between a birth date and a reference date (YYYY-MM-DD strings). */
export function ageOn(birthDate: string, on: string): number {
  const [by, bm, bd] = birthDate.split("-").map(Number);
  const [y, m, d] = on.split("-").map(Number);
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
}

const today = () => new Date().toISOString().slice(0, 10);

/**
 * A child's date of birth (hotel and trip contracts price children by age on the travel / check-in date, e.g. "6 to 11.99").
 * Reports the age on `onDate` to the parent, which keeps sending ages to the quote; the age follows date changes.
 * Births that make the child 18+ on that date are refused (the guest is an adult).
 */
export function ChildBirthDateField({
  id,
  label,
  onDate,
  age,
  onAge,
  invalid,
  className,
  birthDate: typed,
  onBirthDate,
}: {
  id: string;
  label: string;
  /** Travel / check-in date (YYYY-MM-DD); today when not chosen yet. */
  onDate?: string | null;
  age: number | null;
  onAge: (age: number | null) => void;
  invalid?: boolean;
  className?: string;
  /** Starting date, when the caller keeps it (multi-step forms). */
  birthDate?: string;
  onBirthDate?: (date: string) => void;
}) {
  const t = useTranslations("booking");
  const [birthDate, setBirthDate] = useState(typed ?? "");
  const ref = onDate || today();
  const computed = birthDate ? ageOn(birthDate, ref) : null;
  const tooOld = computed != null && computed >= 18;
  const valid = computed != null && computed >= 0 && !tooOld ? computed : null;
  // Back from a later step: the age is known, the birth date is not typed again.
  const shown = birthDate ? valid : age;

  useEffect(() => {
    if (birthDate && valid !== age) onAge(valid);
    // Only the computed age drives the parent; `age` is read to avoid redundant updates.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valid, birthDate]);

  const max = today();
  const [ry, rm, rd] = ref.split("-");
  const min = `${Number(ry) - 18}-${rm}-${String(Number(rd)).padStart(2, "0")}`;

  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <label htmlFor={id} className="text-sm text-ink-700">{label}</label>
      <input
        id={id}
        type="date"
        value={birthDate}
        min={min}
        max={max}
        onChange={(e) => {
          setBirthDate(e.target.value);
          onBirthDate?.(e.target.value);
          if (!e.target.value) onAge(null);
        }}
        aria-invalid={invalid || tooOld || undefined}
        aria-describedby={`${id}-hint`}
        className={cn("h-11 rounded-control border bg-white px-3 text-ink-900", invalid || tooOld ? "border-error" : "border-ink-300")}
      />
      <p id={`${id}-hint`} className={cn("text-xs", tooOld ? "text-error" : "text-ink-500")}>
        {tooOld ? t("childTooOld") : shown != null ? t("ageOnDate", { count: shown }) : t("birthDateHint")}
      </p>
    </div>
  );
}
