import type { PartyValidation } from "@/lib/pricing";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { useTranslations } from "next-intl";

/** Per-unit seats check (CR-1): seats >= riders, every unit carries a rider, an adult per unit. */
export function SeatsCheck({ validation, unitLabel }: { validation: PartyValidation; unitLabel: string }) {
  const t = useTranslations("booking");
  const te = useTranslations("booking.errors");
  const { seatsTotal, unitsTotal, persons } = validation;
  const unitErrors = validation.errors.filter((e) => ["notEnoughSeats", "emptyUnit", "adultPerUnit", "chooseUnit", "maxQuantity"].includes(e.key));
  if (unitErrors.length) {
    return (
      <p className="flex items-start gap-2 rounded-image bg-error-100 px-3 py-2 text-sm text-error" role="alert">
        <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {te(unitErrors[0].key, unitErrors[0].values)}
      </p>
    );
  }
  return (
    <p className="flex items-center gap-2 rounded-image bg-success-100 px-3 py-2 text-sm text-ink-900" role="status">
      <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden />
      {t("seatsOk", { riders: persons, seats: seatsTotal, units: unitsTotal, unit: unitLabel })}
    </p>
  );
}
