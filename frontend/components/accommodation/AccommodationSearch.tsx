"use client";

import { SelectMenu } from "@/components/ui/SelectMenu";
import { Button } from "@/components/ui/Button";
import { Combobox } from "@/components/ui/Combobox";
import { useLocationGroups } from "@/components/ui/locationGroups";
import { Field, Select } from "@/components/ui/Field";
import { usePathname, useRouter } from "@/i18n/navigation";
import { PROPERTY_TYPES, type DestinationSummary, type PropertySort, type PropertyType } from "@/lib/api/types";
import { useToday } from "@/lib/hooks";
import { addDays, cn, parseISODate, toISODate } from "@/lib/utils";
import { ArrowUpDown, Check, MapPin } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState, useTransition, type FormEvent } from "react";
import { PROPERTY_SORTS, toAccommodationQuery, type AccommodationQuery } from "./property";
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
 * Search bar of the property listing (Figma "Accommodation listing", 121:326017): destination or property,
 * "Check-in → check-out", guests and "Search rooms". Picking a property in the search box opens that property's
 * page with the stay.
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

  return (
    <form onSubmit={submit} className={cn("grid gap-4 rounded-card border border-ink-300 bg-white p-4 transition-opacity md:grid-cols-2 md:p-6 lg:grid-cols-[1fr_1fr_1fr_auto] lg:items-end", pending && "opacity-60")}>
      <Combobox
        id={`${id}-d`}
        variant="field"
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
      <StayDatesField checkIn={checkIn} checkOut={checkOut} min={today ?? undefined} onChange={(check_in, check_out) => setDraft({ ...draft, check_in, check_out })} />
      <GuestsField adults={draft.adults} childCount={draft.children} maxAdults={20} onChange={(adults, children) => setDraft({ ...draft, adults, children })} className="md:col-span-2 lg:col-span-1" />
      <Button type="submit" size="md" className="h-12 justify-self-start px-6 md:col-span-2 lg:col-span-1 lg:justify-self-auto">
        {t("searchRooms")}
      </Button>
    </form>
  );
}

/**
 * "Filters" panel of the property listing: a card in the left column on desktop, above the results on smaller
 * screens (Figma mobile listing). Changes are applied with "Apply filters".
 */
export function AccommodationFilters({ query, destinations }: { query: AccommodationQuery; destinations: DestinationSummary[] }) {
  const t = useTranslations("accommodation");
  const tf = useTranslations("filters");
  const id = useId();
  const { go, pending } = useAccommodationNav();
  const [draft, setDraft] = useState(query);

  const fields = (prefix: string) => (
    <div className="flex flex-col gap-4">
      <Field label={tf("destination")} htmlFor={`${id}-${prefix}-d`}>
        <Select id={`${id}-${prefix}-d`} value={draft.destination ?? ""} onChange={(e) => setDraft({ ...draft, destination: e.target.value || undefined })}>
          <option value="">{t("anywhere")}</option>
          {destinations.map((d) => (
            <option key={d.slug} value={d.slug}>{d.name}</option>
          ))}
        </Select>
      </Field>
      <Field label={t("propertyType")} htmlFor={`${id}-${prefix}-t`}>
        <Select id={`${id}-${prefix}-t`} value={draft.type ?? ""} onChange={(e) => setDraft({ ...draft, type: (e.target.value || undefined) as PropertyType | undefined })}>
          <option value="">{t("allTypes")}</option>
          {PROPERTY_TYPES.map((type) => (
            <option key={type} value={type}>{t(`types.${type}`)}</option>
          ))}
        </Select>
      </Field>
      <Field label={t("starRating")} htmlFor={`${id}-${prefix}-s`}>
        <Select id={`${id}-${prefix}-s`} value={draft.stars ?? ""} onChange={(e) => setDraft({ ...draft, stars: Number(e.target.value) || undefined })}>
          <option value="">{t("anyStars")}</option>
          {[3, 4, 5].map((n) => (
            <option key={n} value={n}>{t("starsAndAbove", { count: n })}</option>
          ))}
        </Select>
      </Field>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-ink-900">
        <span className="relative grid size-5 shrink-0 place-items-center">
          <input type="checkbox" className="peer size-5 appearance-none rounded-[4px] border border-ink-300 bg-white checked:border-primary-700 checked:bg-primary-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500" checked={draft.free_cancellation} onChange={(e) => setDraft({ ...draft, free_cancellation: e.target.checked })} />
          <Check className="pointer-events-none absolute size-3.5 text-white opacity-0 peer-checked:opacity-100" strokeWidth={3} aria-hidden />
        </span>
        {tf("freeCancellation")}
      </label>
    </div>
  );

  return (
    <aside aria-labelledby={`${id}-title`} className={cn("self-start rounded-card border border-ink-300 bg-white p-5 transition-opacity md:p-6 lg:p-5", pending && "opacity-60")}>
      <h2 id={`${id}-title`} className="mb-4 font-display text-[28px] font-semibold leading-9 text-ink-900">{tf("title")}</h2>
      {fields("f")}
      <Button variant="outline" size="lg" className="mt-5 w-full" onClick={() => go(draft)}>{t("applyFilters")}</Button>
    </aside>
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
      <span className="sr-only" id={`${id}-sort`}>{tf("sortBy")}</span>
      <div className="w-48">
        <SelectMenu aria-labelledby={`${id}-sort`} appearance="outline" size="sm" align="end" leading={<ArrowUpDown aria-hidden />} value={query.sort} onChange={(e) => go({ ...query, sort: e.target.value as PropertySort })} className="h-10">
          {PROPERTY_SORTS.map((s) => (
            <option key={s} value={s}>{s === "stars" ? t("sortStars") : tf(`sort.${s}`)}</option>
          ))}
        </SelectMenu>
      </div>
    </div>
  );
}
