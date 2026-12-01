import { cn } from "@/lib/utils";
import { Check } from "lucide-react";
import { useTranslations } from "next-intl";

/**
 * "Booking progress" of the checkout (Figma "Trip booking · Step 1" … "Booking confirmed", 121:325452): Travellers
 * and options → Your details → Payment → Confirmation. `current` is 1-based; earlier steps show a check.
 */
export function BookingProgress({ current, className }: { current: 1 | 2 | 3 | 4; className?: string }) {
  const t = useTranslations("checkout");
  const steps = [t("steps.options"), t("steps.details"), t("steps.payment"), t("steps.confirmation")];
  return (
    <ol aria-label={t("stepsLabel")} className={cn("flex items-center gap-3 overflow-x-auto rounded-card border border-ink-300 bg-white px-4 py-4 md:px-5", className)} data-testid="booking-progress">
      {steps.map((label, i) => {
        const n = i + 1;
        const done = n < current;
        const active = n === current;
        return (
          <li key={label} aria-current={active ? "step" : undefined} className={cn("flex min-w-0 items-center gap-3", i < steps.length - 1 && "flex-1")}>
            <span
              className={cn(
                "grid size-8 shrink-0 place-items-center rounded-full text-sm font-medium",
                done ? "bg-primary-700 text-white" : active ? "border-2 border-primary-700 text-primary-700" : "border border-ink-300 text-ink-500",
              )}
            >
              {done ? <Check className="size-4" aria-hidden /> : n}
            </span>
            <span className={cn("whitespace-nowrap text-sm", active || done ? "text-ink-900" : "text-ink-500", !active && "max-md:sr-only")}>
              {label}
              {done && <span className="sr-only"> ({t("stepDone")})</span>}
            </span>
            {i < steps.length - 1 && <span className={cn("h-0.5 min-w-4 flex-1 rounded", done ? "bg-primary-700" : "bg-ink-300")} aria-hidden />}
          </li>
        );
      })}
    </ol>
  );
}
