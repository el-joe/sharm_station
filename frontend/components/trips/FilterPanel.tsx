"use client";

import type { DestinationSummary } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { Check, ChevronDown, CircleCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState, type ReactNode } from "react";
import { FilterSwitchRow } from "./FilterSwitchRow";
import type { ListingKind, ListingState } from "./filters";

function Group({ title, children, defaultOpen = true }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <fieldset className="min-w-0 border-b border-ink-100 py-4 last:border-0">
      <legend className="contents">
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls={id} className="flex w-full items-center justify-between py-1 text-start text-lg font-semibold text-ink-900">
          {title}
          <ChevronDown className={cn("size-5 transition-transform", open && "rotate-180")} aria-hidden />
        </button>
      </legend>
      <div id={id} hidden={!open} className="mt-3">
        {children}
      </div>
    </fieldset>
  );
}

function Option({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "flex min-h-11 w-full items-center gap-3 rounded-control px-2 text-start text-ink-900 hover:bg-ink-100",
      )}
    >
      <span className={cn("grid size-5 shrink-0 place-items-center rounded-[6px] border", selected ? "border-primary-700 bg-primary-700 text-white" : "border-ink-300 bg-white")} aria-hidden>
        {selected && <Check className="size-3.5" strokeWidth={3} />}
      </span>
      {children}
    </button>
  );
}

const PRICE_LIMIT = 1000;

/**
 * Shared filter body for the desktop FilterSidebar and the mobile FilterBottomSheet
 * (Figma Trips listing 77:5807 / Filter sheet 78:19209): Type, Booking type, Destination
 * (checkbox list), Price (range slider + Min/Max), then Pricing and Free cancellation.
 */
export function FilterPanel({
  kind,
  state,
  onChange,
  destinations,
}: {
  kind: ListingKind;
  state: ListingState;
  onChange: (next: ListingState) => void;
  destinations: DestinationSummary[];
}) {
  const t = useTranslations("filters");
  const set = (patch: Partial<ListingState>) => onChange({ ...state, ...patch, page: 1 });
  const toggleType = (type: "single_day" | "multi_day") =>
    set({ type: state.type.includes(type) ? state.type.filter((x) => x !== type) : [...state.type, type] });

  return (
    <div>
      {kind === "trips" && (
        <Group title={t("type")}>
          <Option selected={state.type.includes("single_day")} onClick={() => toggleType("single_day")}>{t("singleDay")}</Option>
          <Option selected={state.type.includes("multi_day")} onClick={() => toggleType("multi_day")}>{t("multiDay")}</Option>
        </Group>
      )}
      <Group title={t("bookingType")}>
        {(["private", "group"] as const).map((bt) => (
          <Option key={bt} selected={state.booking_type === bt} onClick={() => set({ booking_type: state.booking_type === bt ? undefined : bt })}>
            {t(bt)}
          </Option>
        ))}
      </Group>
      {destinations.length > 0 && (
        <Group title={kind === "packages" ? t("destinations") : t("destination")}>
          {destinations.map((d) => (
            <Option key={d.slug} selected={state.destination === d.slug} onClick={() => set({ destination: state.destination === d.slug ? undefined : d.slug })}>
              {d.name}
            </Option>
          ))}
        </Group>
      )}
      <Group title={t("price")}>
        <PriceRange min={state.price_min} max={state.price_max} onChange={(price_min, price_max) => set({ price_min, price_max })} />
      </Group>
      {kind === "trips" && (
        <Group title={t("pricingMode")} defaultOpen={false}>
          {(["per_person", "per_unit"] as const).map((pm) => (
            <Option key={pm} selected={state.pricing_mode === pm} onClick={() => set({ pricing_mode: state.pricing_mode === pm ? undefined : pm })}>
              {t(pm)}
            </Option>
          ))}
        </Group>
      )}
      <div className="pt-4">
        <FilterSwitchRow
          icon={<CircleCheck className="size-6" aria-hidden />}
          label={t("freeCancellation")}
          helper={t("freeCancellationHelper")}
          checked={state.free_cancellation}
          onChange={(v) => set({ free_cancellation: v })}
        />
      </div>
    </div>
  );
}

/** Two-thumb price slider with Min / Max fields (EUR; the hint says prices follow the chosen currency). */
function PriceRange({ min, max, onChange }: { min?: number; max?: number; onChange: (min: number | undefined, max: number | undefined) => void }) {
  const t = useTranslations("filters");
  const [lo, setLo] = useState(min ?? 0);
  const [hi, setHi] = useState(max ?? PRICE_LIMIT);
  const [last, setLast] = useState([min, max]);
  // Follow outside changes (chips, "Clear all") without an effect.
  if (last[0] !== min || last[1] !== max) {
    setLast([min, max]);
    setLo(min ?? 0);
    setHi(max ?? PRICE_LIMIT);
  }
  const commit = (a = lo, b = hi) => {
    const nextMin = a > 0 ? a : undefined;
    const nextMax = b < PRICE_LIMIT ? b : undefined;
    if (nextMin !== min || nextMax !== max) onChange(nextMin, nextMax);
  };
  const pct = (v: number) => `${(v / PRICE_LIMIT) * 100}%`;
  const thumb =
    "pointer-events-none absolute inset-x-0 top-1/2 h-0 w-full -translate-y-1/2 appearance-none bg-transparent [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:size-6 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-primary-700 [&::-moz-range-thumb]:bg-white [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:size-6 [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-primary-700 [&::-webkit-slider-thumb]:bg-white";
  const field = "flex h-10 items-center gap-2 rounded-control border border-ink-300 bg-white px-3 text-sm focus-within:border-primary-500";
  return (
    <div>
      <p className="text-xs text-ink-500">{t("priceHint")}</p>
      <div className="relative mx-3 mt-4 h-6">
        <span className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-ink-100" aria-hidden />
        <span className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-primary-700" style={{ insetInlineStart: pct(lo), insetInlineEnd: `calc(100% - ${pct(hi)})` }} aria-hidden />
        <input type="range" min={0} max={PRICE_LIMIT} step={10} value={lo} aria-label={t("minPrice")} className={thumb} onChange={(e) => setLo(Math.min(Number(e.target.value), hi - 10))} onPointerUp={() => commit()} onKeyUp={() => commit()} />
        <input type="range" min={0} max={PRICE_LIMIT} step={10} value={hi} aria-label={t("maxPrice")} className={thumb} onChange={(e) => setHi(Math.max(Number(e.target.value), lo + 10))} onPointerUp={() => commit()} onKeyUp={() => commit()} />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <label className={field}>
          <span className="text-xs text-ink-500">{t("min")}</span>
          <input type="number" inputMode="numeric" min={0} max={PRICE_LIMIT} value={lo} onChange={(e) => setLo(Math.max(0, Number(e.target.value) || 0))} onBlur={() => commit()} onKeyDown={(e) => e.key === "Enter" && commit()} className="w-full min-w-0 bg-transparent text-ink-900 focus:outline-none" />
        </label>
        <label className={field}>
          <span className="text-xs text-ink-500">{t("max")}</span>
          <input type="number" inputMode="numeric" min={0} max={PRICE_LIMIT} value={hi} onChange={(e) => setHi(Math.min(PRICE_LIMIT, Number(e.target.value) || 0))} onBlur={() => commit()} onKeyDown={(e) => e.key === "Enter" && commit()} className="w-full min-w-0 bg-transparent text-ink-900 focus:outline-none" />
        </label>
      </div>
    </div>
  );
}

