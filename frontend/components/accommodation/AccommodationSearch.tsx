"use client";

import { AmenityIcon } from "@/components/accommodation/AmenityIcon";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Combobox } from "@/components/ui/Combobox";
import { useLocationGroups } from "@/components/ui/locationGroups";
import { SelectMenu } from "@/components/ui/SelectMenu";
import { usePathname, useRouter } from "@/i18n/navigation";
import { PROPERTY_TYPES, type DestinationSummary, type PropertySort } from "@/lib/api/types";
import { useCurrency } from "@/lib/currency";
import { useToday } from "@/lib/hooks";
import { addDays, cn, parseISODate, toISODate } from "@/lib/utils";
import { ArrowUpDown, CalendarDays, Check, ChevronDown, MapPin, Search, SlidersHorizontal, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { PROPERTY_SORTS, RATING_OPTIONS, reviewWord, toAccommodationQuery, type AccommodationQuery } from "./property";
import { GuestsField, StayDatesField } from "./StayFields";

export type { AccommodationQuery };

/** Navigates the listing to a new search, keeping the List / Map choice (?view=map); any change starts from page 1. */
function useAccommodationNav() {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const go = (q: AccommodationQuery) =>
    startTransition(() => {
      const view = new URLSearchParams(window.location.search).get("view");
      router.push({ pathname, query: { ...toAccommodationQuery(q), ...(view === "map" ? { view } : {}) } }, { scroll: false });
    });
  return { go, pending, router, startTransition };
}

/**
 * Search bar of the property listing (Penpot "Accommodation listing — v2"): destination or property | check-in |
 * check-out | guests | "Search hotels". One row on desktop, 2 × 2 on tablet, stacked on mobile. Picking a property in
 * the search box opens that property's page with the stay.
 */
export function AccommodationSearch({ query, destinations, buildings }: { query: AccommodationQuery; destinations: DestinationSummary[]; buildings: { slug: string; name: string }[] }) {
  const t = useTranslations("accommodation");
  const id = useId();
  const today = useToday();
  const { go, pending, router, startTransition } = useAccommodationNav();
  const [draft, setDraft] = useState(query);
  const [property, setProperty] = useState<string | null>(null);
  const groups = useLocationGroups();
  const [placeText, setPlaceText] = useState(() => destinations.find((d) => d.slug === query.destination)?.name ?? "");

  const defaultIn = today ? toISODate(addDays(parseISODate(today), 14)) : "";
  const checkIn = draft.check_in ?? defaultIn;
  const checkOut = draft.check_out ?? (checkIn ? toISODate(addDays(parseISODate(checkIn), 3)) : "");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next = { ...draft, check_in: checkIn || undefined, check_out: checkOut || undefined };
    if (property) {
      const { adults, children, check_in, check_out } = toAccommodationQuery(next);
      startTransition(() => router.push({ pathname: `/buildings/${property}`, query: { adults, ...(children ? { children } : {}), ...(check_in ? { check_in } : {}), ...(check_out ? { check_out } : {}) } }));
      return;
    }
    go(next);
  };

  const divider = <span className="hidden h-10 w-px shrink-0 self-center bg-ink-300 lg:block" aria-hidden />;

  return (
    <form
      onSubmit={submit}
      className={cn(
        "grid grid-cols-2 gap-2 rounded-card bg-white p-3 shadow-raised transition-opacity md:gap-3 md:p-4 lg:flex lg:items-center lg:gap-2 lg:p-2.5",
        pending && "opacity-60",
      )}
    >
      <div className="col-span-2 min-w-0 md:col-span-1 lg:flex-[1.3]">
        <Combobox
          id={`${id}-d`}
          variant="bar"
          label={t("destination")}
          icon={<MapPin aria-hidden />}
          placeholder={t("anywhere")}
          value={placeText}
          onInputChange={setPlaceText}
          onSelect={(option) => {
            if (!option) {
              setProperty(null);
              setDraft({ ...draft, destination: undefined });
            } else if (option.value.startsWith("hotel:")) {
              setProperty(option.value.slice(6));
            } else {
              setProperty(null);
              setDraft({ ...draft, destination: option.value });
            }
          }}
          groups={[groups.destinations(destinations, "stays"), groups.hotels(buildings.map((b) => ({ slug: b.slug, name: b.name, stars: 0, city: "" })))]}
          loadGroups={groups.remote("stays")}
          emptyText={groups.labels.noMatches}
          clearLabel={groups.labels.clear}
          loadingText={groups.labels.searching}
        />
      </div>
      <span className="hidden lg:order-last lg:block lg:h-10 lg:w-px lg:self-center lg:bg-ink-300" aria-hidden />
      <GuestsField
        icon={<Users aria-hidden />}
        adults={draft.adults}
        childCount={draft.children}
        maxAdults={20}
        onChange={(adults, children) => setDraft({ ...draft, adults, children })}
        className="order-last col-span-2 min-w-0 md:order-none md:col-span-1 lg:order-last lg:flex-1"
      />
      {divider}
      <StayDatesField
        icon={<CalendarDays aria-hidden />}
        checkIn={checkIn}
        checkOut={checkOut}
        min={today ?? undefined}
        onChange={(check_in, check_out) => setDraft({ ...draft, check_in, check_out })}
        cellClassName="min-w-0 lg:flex-1"
      />
      <Button type="submit" size="lg" className="order-last col-span-2 h-12 gap-2 px-6 lg:h-[52px] lg:shrink-0">
        <Search className="size-5" aria-hidden />
        {t("searchHotels")}
      </Button>
    </form>
  );
}

type FilterKey = "stars" | "destination" | "type" | "amenities" | "rating" | "price";

/** Popover under a filter chip with "Clear" / "Apply"; closes on outside click and Escape. */
function ChipPopover({ label, active, open, onToggle, onClose, onClear, onApply, children, align }: {
  label: string;
  active: boolean;
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  onClear: () => void;
  onApply: () => void;
  children: ReactNode;
  align?: "end";
}) {
  const t = useTranslations("accommodation");
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && onClose();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);
  return (
    <div ref={ref} className="relative shrink-0">
      <FilterChip label={label} active={active} expanded={open} controls={`${id}-panel`} onClick={onToggle} />
      {open && (
        <div id={`${id}-panel`} role="group" aria-label={label} className={cn("absolute top-full z-40 mt-2 w-[280px] rounded-card border border-ink-100 bg-white p-4 shadow-raised", align === "end" ? "end-0" : "start-0")}>
          <p className="mb-1 font-bold text-ink-900">{label}</p>
          {children}
          <div className="mt-3 flex items-center justify-between gap-2">
            <Button variant="outline" size="sm" onClick={onClear}>{t("clear")}</Button>
            <Button variant="primary" size="sm" onClick={onApply}>{t("apply")}</Button>
          </div>
        </div>
      )}
    </div>
  );
}

function FilterChip({ label, active, expanded, controls, onClick }: { label: string; active: boolean; expanded?: boolean; controls?: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={expanded}
      aria-controls={controls}
      className={cn(
        "inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-pill border px-3.5 text-sm font-medium transition-colors",
        active ? "border-primary-700 bg-primary-700 text-white" : "border-ink-300 bg-white text-ink-900 hover:border-ink-500",
      )}
    >
      {label}
      <ChevronDown className={cn("size-4 transition-transform", expanded && "rotate-180")} aria-hidden />
    </button>
  );
}

function Option({ type, name, checked, onChange, children }: { type: "radio" | "checkbox"; name: string; checked: boolean; onChange: () => void; children: ReactNode }) {
  return (
    <label className="flex min-h-10 cursor-pointer items-center gap-3 text-sm text-ink-900">
      <span className="relative grid size-5 shrink-0 place-items-center">
        <input
          type={type}
          name={name}
          checked={checked}
          onChange={onChange}
          className={cn(
            "peer size-5 appearance-none border border-ink-300 bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500",
            type === "radio" ? "rounded-full checked:border-[6px] checked:border-primary-700" : "rounded-[5px] checked:border-primary-700 checked:bg-primary-700",
          )}
        />
        {type === "checkbox" && <Check className="pointer-events-none absolute size-3.5 text-white opacity-0 peer-checked:opacity-100" strokeWidth={3} aria-hidden />}
      </span>
      {children}
    </label>
  );
}

/**
 * Filter chips of the property listing (Penpot "Accommodation listing — v2"): star rating, destination, property
 * type, facilities, guest rating, price range and free cancellation. From tablet up each chip opens a popover; on
 * mobile the chips scroll sideways and open the "Filters" bottom sheet with every filter.
 */
export function AccommodationFilterBar({ query, destinations, amenities, total }: { query: AccommodationQuery; destinations: DestinationSummary[]; amenities: { code: string; label: string; icon: string }[]; total: number }) {
  const t = useTranslations("accommodation");
  const tf = useTranslations("filters");
  const tp = useTranslations("property");
  const { go, pending } = useAccommodationNav();
  const { currency, convert } = useCurrency();
  const [draft, setDraft] = useState(query);
  const [open, setOpen] = useState<FilterKey | null>(null);
  const [sheet, setSheet] = useState(false);
  const rate = convert(1);
  const toLocal = (eur?: number) => (eur == null ? "" : String(Math.round(eur * rate)));
  const toEur = (v: string) => (v.trim() === "" || Number.isNaN(Number(v)) ? undefined : Math.round(Number(v) / rate));
  const [priceText, setPriceText] = useState({ min: toLocal(query.price_min), max: toLocal(query.price_max) });

  const reset = () => {
    setDraft(query);
    setPriceText({ min: toLocal(query.price_min), max: toLocal(query.price_max) });
  };
  const toggle = (key: FilterKey) => {
    if (!window.matchMedia("(min-width: 768px)").matches) {
      reset();
      setSheet(true);
      return;
    }
    reset();
    setOpen(open === key ? null : key);
  };
  const withPrice = (q: AccommodationQuery) => ({ ...q, price_min: toEur(priceText.min), price_max: toEur(priceText.max) });
  const apply = (q: AccommodationQuery = withPrice(draft)) => {
    setOpen(null);
    setSheet(false);
    go(q);
  };
  const cleared: Record<FilterKey, Partial<AccommodationQuery>> = {
    stars: { stars: undefined },
    destination: { destination: undefined },
    type: { type: undefined },
    amenities: { amenities: [] },
    rating: { rating_min: undefined },
    price: { price_min: undefined, price_max: undefined },
  };

  const destinationName = destinations.find((d) => d.slug === query.destination)?.name;
  const ratingLabel = (r: number) => `${r}+ ${tp(`review.${reviewWord(r)}`)}`;
  const chips: { key: FilterKey; label: string; active: boolean }[] = [
    { key: "stars", label: query.stars ? t("starsAndAbove", { count: query.stars }) : t("starRating"), active: !!query.stars },
    { key: "destination", label: destinationName ?? tf("destination"), active: !!query.destination },
    { key: "type", label: query.type ? t(`types.${query.type}`) : t("propertyType"), active: !!query.type },
    { key: "amenities", label: query.amenities.length ? t("facilitiesCount", { count: query.amenities.length }) : t("facilities"), active: query.amenities.length > 0 },
    { key: "rating", label: query.rating_min ? ratingLabel(query.rating_min) : t("guestRating"), active: !!query.rating_min },
    { key: "price", label: t("priceRange"), active: query.price_min != null || query.price_max != null },
  ];
  const activeCount = chips.filter((c) => c.active).length + (query.free_cancellation ? 1 : 0);

  const body = (key: FilterKey, prefix: string): ReactNode => {
    switch (key) {
      case "stars":
        return [undefined, 5, 4, 3].map((n) => (
          <Option key={n ?? 0} type="radio" name={`${prefix}-stars`} checked={draft.stars === n} onChange={() => setDraft({ ...draft, stars: n })}>
            {n ? (n === 5 ? t("fiveStars") : t("starsAndAbove", { count: n })) : t("anyStars")}
          </Option>
        ));
      case "destination":
        return [{ slug: undefined, name: t("anywhere") }, ...destinations].map((d) => (
          <Option key={d.slug ?? "any"} type="radio" name={`${prefix}-destination`} checked={draft.destination === d.slug} onChange={() => setDraft({ ...draft, destination: d.slug })}>
            {d.name}
          </Option>
        ));
      case "type":
        return [undefined, ...PROPERTY_TYPES].map((type) => (
          <Option key={type ?? "all"} type="radio" name={`${prefix}-type`} checked={draft.type === type} onChange={() => setDraft({ ...draft, type })}>
            {type ? t(`types.${type}`) : t("allTypes")}
          </Option>
        ));
      case "amenities":
        return (
          <div className="max-h-72 overflow-y-auto">
            {amenities.map((a) => {
              const on = draft.amenities.includes(a.code);
              return (
                <Option key={a.code} type="checkbox" name={`${prefix}-amenities`} checked={on} onChange={() => setDraft({ ...draft, amenities: on ? draft.amenities.filter((c) => c !== a.code) : [...draft.amenities, a.code] })}>
                  <AmenityIcon icon={a.icon} className="size-4 text-ink-700" />
                  {a.label}
                </Option>
              );
            })}
          </div>
        );
      case "rating":
        return [undefined, ...RATING_OPTIONS].map((r) => (
          <Option key={r ?? 0} type="radio" name={`${prefix}-rating`} checked={draft.rating_min === r} onChange={() => setDraft({ ...draft, rating_min: r })}>
            {r ? ratingLabel(r) : t("anyRating")}
          </Option>
        ));
      case "price":
        return (
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            {(["min", "max"] as const).map((k) => (
              <label key={k} className="flex flex-col gap-1 text-xs text-ink-500">
                {t(k === "min" ? "minNight" : "maxNight")}
                <span className="flex h-11 items-center gap-1.5 rounded-control border border-ink-300 bg-white px-3 focus-within:border-primary-500">
                  <span className="text-sm text-ink-500">{currency}</span>
                  <input
                    inputMode="numeric"
                    value={priceText[k]}
                    onChange={(e) => setPriceText({ ...priceText, [k]: e.target.value.replace(/[^\d]/g, "") })}
                    className="w-full min-w-0 bg-transparent text-sm font-semibold text-ink-900 focus:outline-none"
                  />
                </span>
              </label>
            ))}
          </div>
        );
    }
  };

  const freeCancel = (
    <button
      type="button"
      aria-pressed={query.free_cancellation}
      onClick={() => apply({ ...query, free_cancellation: !query.free_cancellation })}
      className={cn(
        "inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-pill border px-3.5 text-sm font-medium transition-colors",
        query.free_cancellation ? "border-success bg-success-100 text-success" : "border-ink-300 bg-white text-ink-900 hover:border-ink-500",
      )}
    >
      <Check className="size-4 text-success" aria-hidden />
      {tf("freeCancellation")}
    </button>
  );

  return (
    <div className={cn("transition-opacity", pending && "opacity-60")}>
      <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:overflow-visible md:px-0 md:pb-0">
        <button type="button" onClick={() => { reset(); setSheet(true); }} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-control border border-ink-300 bg-white px-3.5 text-sm font-semibold text-ink-900 md:hidden">
          <SlidersHorizontal className="size-4" aria-hidden />
          {t("filtersCount", { count: activeCount })}
        </button>
        <span className="hidden shrink-0 items-center gap-1.5 pe-1 text-sm font-semibold text-ink-900 md:inline-flex">
          <SlidersHorizontal className="size-4" aria-hidden />
          {t("filterResults")}
        </span>
        {chips.map((c, i) => (
          <ChipPopover
            key={c.key}
            label={c.label}
            active={c.active}
            open={open === c.key}
            onToggle={() => toggle(c.key)}
            onClose={() => setOpen(null)}
            onClear={() => apply({ ...query, ...cleared[c.key] })}
            onApply={() => apply()}
            align={i >= chips.length - 2 ? "end" : undefined}
          >
            {body(c.key, "p")}
          </ChipPopover>
        ))}
        {freeCancel}
      </div>

      <BottomSheet
        open={sheet}
        onClose={() => setSheet(false)}
        title={tf("title")}
        closeLabel={tf("close")}
        footer={
          <div className="flex gap-2 p-4">
            <Button variant="outline" size="lg" onClick={() => apply({ ...query, stars: undefined, destination: undefined, type: undefined, amenities: [], rating_min: undefined, price_min: undefined, price_max: undefined, free_cancellation: false })}>
              {tf("clearAll")}
            </Button>
            <Button variant="primary" size="lg" className="flex-1" onClick={() => apply()}>{t("showProperties", { count: total })}</Button>
          </div>
        }
      >
        <div className="flex flex-col divide-y divide-ink-100 px-4">
          {chips.map((c) => (
            <fieldset key={c.key} className="m-0 min-w-0 border-0 px-0 py-3">
              <legend className="mb-1 pt-3 font-bold text-ink-900">{c.key === "destination" ? tf("destination") : c.key === "stars" ? t("starRating") : c.key === "type" ? t("propertyType") : c.key === "amenities" ? t("facilities") : c.key === "rating" ? t("guestRating") : t("pricePerNight")}</legend>
              {body(c.key, "s")}
            </fieldset>
          ))}
          <div className="py-4">
            <Option type="checkbox" name="s-free" checked={draft.free_cancellation} onChange={() => setDraft({ ...draft, free_cancellation: !draft.free_cancellation })}>
              {t("freeCancellationOnly")}
            </Option>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}

/** "Sort by" menu of the property listing (results header). */
export function AccommodationSort({ query }: { query: AccommodationQuery }) {
  const t = useTranslations("accommodation");
  const tf = useTranslations("filters");
  const { go } = useAccommodationNav();
  const id = useId();
  return (
    <div className="flex items-center gap-2 text-sm text-ink-700">
      <span className="max-sm:sr-only" id={`${id}-sort`}>{tf("sortBy")}:</span>
      <div className="w-44 sm:w-48">
        <SelectMenu aria-labelledby={`${id}-sort`} appearance="outline" size="sm" align="end" leading={<ArrowUpDown aria-hidden />} value={query.sort} onChange={(e) => go({ ...query, sort: e.target.value as PropertySort })} className="h-10">
          {PROPERTY_SORTS.map((s) => (
            <option key={s} value={s}>{s === "stars" ? t("sortStars") : tf(`sort.${s}`)}</option>
          ))}
        </SelectMenu>
      </div>
    </div>
  );
}
