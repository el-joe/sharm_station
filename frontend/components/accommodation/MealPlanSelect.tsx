"use client";

import type { MealPlanOption, RoomSummary } from "@/lib/api/types";
import { useCurrency } from "@/lib/currency";
import { cn } from "@/lib/utils";
import { ChevronDown, Coffee, UtensilsCrossed } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";

/** The plan shown when the guest has not picked one: the room's included plan. */
export function includedPlan(room: Pick<RoomSummary, "meal_plans">): MealPlanOption | null {
  const plans = room.meal_plans ?? [];
  return plans.find((p) => p.included) ?? plans[0] ?? null;
}

/** Meal plan supplement of one room per night for its guests (EUR). */
export function planNightSupplement(plan: MealPlanOption | null | undefined, adults: number, children: number): number {
  if (!plan || plan.included) return 0;
  return plan.adult_price * adults + plan.child_price * children;
}

/**
 * Meal plan of a room (Penpot "Meal plans — v1"): a dropdown of the plans the admin offers for the room, each with its
 * description and "Included" or its supplement per adult per night. One plan: a fixed label. No plans: nothing.
 */
export function MealPlanSelect({ room, value, onChange, className, roomName }: { room: Pick<RoomSummary, "meal_plans">; value: number | null | undefined; onChange: (id: number) => void; className?: string; roomName: string }) {
  const t = useTranslations("mealPlan");
  const { format: money } = useCurrency();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const id = useId();
  const plans = room.meal_plans ?? [];
  const current = plans.find((p) => p.id === value) ?? includedPlan(room);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  if (!current) return null;
  const Icon = current.code === "RO" ? UtensilsCrossed : Coffee;
  const label = current.included && plans.length > 1 ? t("withIncluded", { name: current.name }) : current.name;

  if (plans.length === 1) {
    return (
      <p className={cn("flex items-center gap-2 rounded-control bg-success-100 px-3 py-2 text-[13px] font-semibold text-success", className)} data-testid="meal-plan">
        <Icon className="size-4 shrink-0" aria-hidden /> {label}
      </p>
    );
  }

  return (
    <div ref={root} className={cn("relative", className)} data-testid="meal-plan">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={id}
        aria-label={t("chooseAria", { room: roomName, plan: current.name })}
        className={cn("flex min-h-10 w-full items-center justify-between gap-2 rounded-control border bg-white px-3 text-[13px] font-semibold text-primary-700 transition-colors hover:border-primary-700", open ? "border-2 border-primary-700" : "border-ink-300")}
      >
        <span className="flex min-w-0 items-center gap-2"><Icon className="size-4 shrink-0" aria-hidden /><span className="line-clamp-2 text-start leading-tight">{label}</span></span>
        <ChevronDown className={cn("size-4 shrink-0 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <fieldset id={id} className="absolute end-0 top-full z-20 mt-1.5 w-full min-w-[280px] rounded-card border border-ink-100 bg-white p-1.5 shadow-raised sm:w-[340px]">
          <legend className="sr-only">{t("legend", { room: roomName })}</legend>
          {plans.map((p) => {
            const checked = p.id === current.id;
            return (
              <label key={p.id} className={cn("flex cursor-pointer items-start justify-between gap-3 rounded-image p-2.5 hover:bg-ink-100", checked && "bg-primary-100 hover:bg-primary-100")} data-testid="meal-plan-option">
                <span className="flex min-w-0 items-start gap-2.5">
                  <input
                    type="radio"
                    name={id}
                    checked={checked}
                    onChange={() => {
                      onChange(p.id);
                      setOpen(false);
                    }}
                    className="mt-0.5 size-[18px] shrink-0 accent-primary-700"
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-bold text-ink-900">{p.name}</span>
                    {p.description && <span className="block text-xs text-ink-500">{p.description}</span>}
                  </span>
                </span>
                <span className="shrink-0 text-end">
                  {p.included ? (
                    <span className="text-sm font-bold text-success">{t("included")}</span>
                  ) : (
                    <>
                      <span className="block text-sm font-bold text-cta-600">+{money(p.adult_price)}</span>
                      <span className="block text-[11px] text-ink-500">{t("perAdultNight")}</span>
                    </>
                  )}
                </span>
              </label>
            );
          })}
        </fieldset>
      )}
    </div>
  );
}
