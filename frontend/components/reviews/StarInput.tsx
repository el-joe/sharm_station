"use client";

import { cn } from "@/lib/utils";
import { Star } from "lucide-react";
import { useTranslations } from "next-intl";

/** 1 to 5 stars as a radio group. */
export function StarInput({ value, onChange, label, large }: { value: number; onChange: (rating: number) => void; label: string; large?: boolean }) {
  const t = useTranslations("reviews");
  return (
    <div className="flex gap-1" role="radiogroup" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={t("starsOption", { count: n })} onClick={() => onChange(n)} className={cn("grid place-items-center rounded-control hover:bg-sand-50", large ? "size-14" : "size-11")}>
          <Star className={cn(large ? "size-10" : "size-7", n <= value ? "fill-gold-500 text-gold-500" : "text-ink-300")} aria-hidden />
        </button>
      ))}
    </div>
  );
}
