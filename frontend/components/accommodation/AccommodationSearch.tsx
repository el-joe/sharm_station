"use client";

import { SelectMenu } from "@/components/ui/SelectMenu";
import { FilterSwitchRow } from "@/components/trips/FilterSwitchRow";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Combobox } from "@/components/ui/Combobox";
import { useLocationGroups } from "@/components/ui/locationGroups";
import { Field, Input, Select } from "@/components/ui/Field";
import { usePathname, useRouter } from "@/i18n/navigation";
import { PROPERTY_TYPES, type DestinationSummary, type PropertySort, type PropertyType } from "@/lib/api/types";
import { useToday } from "@/lib/hooks";
import { addDays, cn, nightsBetween, parseISODate, toISODate } from "@/lib/utils";
import { ArrowUpDown, CircleCheck, MapPin, Search, SlidersHorizontal } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useId, useState, useTransition, type FormEvent } from "react";
import { noon, PROPERTY_SORTS, toAccommodationQuery, type AccommodationQuery } from "./property";

export type { AccommodationQuery };

/**
 * Search bar (destination or property, dates, guests) + filters of the property listing (SRS 6.3). Picking a
 * property in the search box opens that property's page with the stay.
 */
export function AccommodationSearch({ query, destinations, buildings, total }: { query: AccommodationQuery; destinations: DestinationSummary[]; buildings: { slug: string; name: string }[]; total: number }) {
  const t = useTranslations("accommodation");
  const tf = useTranslations("filters");
  const format = useFormatter();
  const router = useRouter();
  const pathname = usePathname();
  const id = useId();
  const today = useToday();
  const [pending, startTransition] = useTransition();
  const [draft, setDraft] = useState(query);
  const [property, setProperty] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  const groups = useLocationGroups();
  const [placeText, setPlaceText] = useState(() => destinations.find((d) => d.slug === query.destination)?.name ?? "");

  const defaultIn = today ? toISODate(addDays(parseISODate(today), 14)) : "";
  const checkIn = draft.check_in ?? defaultIn;
  const checkOut = draft.check_out ?? (checkIn ? toISODate(addDays(parseISODate(checkIn), 3)) : "");

  const go = (q: AccommodationQuery) =>
    startTransition(() => {
      // Keep the List / Map choice (?view=map) when the filters change; any change starts again from page 1.
      const view = new URLSearchParams(window.location.search).get("view");
      router.push({ pathname, query: { ...toAccommodationQuery(q), ...(view === "map" ? { view } : {}) } }, { scroll: false });
    });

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

  const filters = (q: AccommodationQuery, set: (q: AccommodationQuery) => void) => (
    <div className="grid gap-4 lg:grid-cols-4 lg:items-end">
      <Field label={tf("destination")} htmlFor={`${id}-fd`}>
        <Select id={`${id}-fd`} value={q.destination ?? ""} onChange={(e) => set({ ...q, destination: e.target.value || undefined })}>
          <option value="">{t("anywhere")}</option>
          {destinations.map((d) => (
            <option key={d.slug} value={d.slug}>{d.name}</option>
          ))}
        </Select>
      </Field>
      <Field label={t("propertyType")} htmlFor={`${id}-ft`}>
        <Select id={`${id}-ft`} value={q.type ?? ""} onChange={(e) => set({ ...q, type: (e.target.value || undefined) as PropertyType | undefined })}>
          <option value="">{t("allTypes")}</option>
          {PROPERTY_TYPES.map((type) => (
            <option key={type} value={type}>{t(`types.${type}`)}</option>
          ))}
        </Select>
      </Field>
      <Field label={t("starRating")} htmlFor={`${id}-fs`}>
        <Select id={`${id}-fs`} value={q.stars ?? ""} onChange={(e) => set({ ...q, stars: Number(e.target.value) || undefined })}>
          <option value="">{t("anyStars")}</option>
          {[3, 4, 5].map((n) => (
            <option key={n} value={n}>{t("starsAndAbove", { count: n })}</option>
          ))}
        </Select>
      </Field>
      <FilterSwitchRow icon={<CircleCheck className="size-6" aria-hidden />} label={tf("freeCancellation")} helper={t("freeCancellationHelper")} checked={q.free_cancellation} onChange={(v) => set({ ...q, free_cancellation: v })} />
    </div>
  );

  const nights = query.check_in && query.check_out ? nightsBetween(query.check_in, query.check_out) : 0;
  const summary = [
    t("results", { count: total }),
    nights > 0 ? format.dateTimeRange(noon(query.check_in!), noon(query.check_out!), { day: "numeric", month: "long" }) : null,
    nights > 0 ? t("nights", { count: nights }) : null,
  ].filter(Boolean).join(" · ");

  return (
    <div className={cn("flex flex-col gap-6 transition-opacity", pending && "opacity-60")}>
      <form onSubmit={submit} className="grid gap-4 rounded-card border border-ink-100 bg-white p-4 shadow-card md:grid-cols-2 md:p-6 lg:grid-cols-[1.3fr_1fr_1fr_0.7fr_0.7fr_auto] lg:items-end">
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
        <Field label={t("checkIn")} htmlFor={`${id}-in`}>
          <Input id={`${id}-in`} type="date" value={checkIn} min={today ?? undefined} onChange={(e) => {
            const v = e.target.value;
            setDraft({ ...draft, check_in: v, check_out: checkOut && checkOut > v ? checkOut : toISODate(addDays(parseISODate(v), 1)) });
          }} />
        </Field>
        <Field label={t("checkOut")} htmlFor={`${id}-out`}>
          <Input id={`${id}-out`} type="date" value={checkOut} min={checkIn || undefined} onChange={(e) => setDraft({ ...draft, check_in: checkIn, check_out: e.target.value })} />
        </Field>
        <Field label={t("adults")} htmlFor={`${id}-a`}>
          <Select id={`${id}-a`} value={draft.adults} onChange={(e) => setDraft({ ...draft, adults: Number(e.target.value) })}>
            {Array.from({ length: 6 }, (_, i) => i + 1).map((n) => (<option key={n} value={n}>{n}</option>))}
          </Select>
        </Field>
        <Field label={t("children")} htmlFor={`${id}-c`}>
          <Select id={`${id}-c`} value={draft.children} onChange={(e) => setDraft({ ...draft, children: Number(e.target.value) })}>
            {Array.from({ length: 5 }, (_, i) => i).map((n) => (<option key={n} value={n}>{n}</option>))}
          </Select>
        </Field>
        <Button type="submit" size="md" className="h-12 md:col-span-2 lg:col-span-1" icon={<Search className="size-5" aria-hidden />}>
          {t("search")}
        </Button>
      </form>

      <div className="hidden lg:block">
        {filters(query, go)}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-ink-700" role="status" data-testid="results-summary">{summary}</p>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="h-11 lg:hidden" icon={<SlidersHorizontal className="size-4" aria-hidden />} onClick={() => { setDraft(query); setSheet(true); }}>
            {tf("title")}
          </Button>
          <div className="flex items-center gap-2 text-sm text-ink-700">
            <span className="max-sm:sr-only" id="rooms-sort-label">{tf("sortBy")}</span>
            <div className="w-48">
              <SelectMenu aria-labelledby="rooms-sort-label" appearance="outline" size="sm" align="end" leading={<ArrowUpDown aria-hidden />} value={query.sort} onChange={(e) => go({ ...query, sort: e.target.value as PropertySort })} className="h-11">
                {PROPERTY_SORTS.map((s) => (
                  <option key={s} value={s}>{s === "stars" ? t("sortStars") : tf(`sort.${s}`)}</option>
                ))}
              </SelectMenu>
            </div>
          </div>
        </div>
      </div>

      <BottomSheet open={sheet} onClose={() => setSheet(false)} title={tf("title")} closeLabel={tf("close")} className="lg:hidden" footer={
        <Button size="lg" className="w-full" onClick={() => { setSheet(false); go(draft); }}>{tf("apply")}</Button>
      }>
        {filters(draft, setDraft)}
      </BottomSheet>
    </div>
  );
}
