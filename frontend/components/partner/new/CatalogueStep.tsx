"use client";

import { AmenityIcon } from "@/components/accommodation/AmenityIcon";
import { PropertyStars } from "@/components/accommodation/PropertyCard";
import { NationalityCombobox } from "@/components/nationality/NationalityCombobox";
import { AppImage } from "@/components/ui/AppImage";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Field";
import { Link } from "@/i18n/navigation";
import { api } from "@/lib/api/client";
import type { CatalogueService, Locale, PartnerCatalogueItem } from "@/lib/api/types";
import { useCurrency } from "@/lib/currency";
import { useDebounced } from "@/lib/hooks";
import { useNationality } from "@/lib/nationality";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { BedDouble, CalendarClock, CalendarDays, Car, CircleCheck, Clock, Coffee, FileDown, Hotel, Info, Luggage, MapPin, Maximize2, Route, Search, Ship, Sun, UserRoundCheck, Users, type LucideIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { PartnerData } from "../PartnerStates";
import { Chip, CommissionPill, SERVICES } from "../shared";
import { usePartnerQuery } from "../usePartnerQuery";

export interface CatalogueFilters {
  service: CatalogueService;
  q: string;
  destination: string;
  date: string;
}

const SERVICE_ICONS: Record<CatalogueService, LucideIcon> = { accommodation: Hotel, single_day_trips: Sun, multi_day_trips: Route, nile_trips: Ship, packages: Luggage, transfers: Car };

/** Step 1 (Figma 257:35545): client nationality, service tabs, search / destination / date, products at partner price. */
export function CatalogueStep({
  nationality,
  onNationality,
  filters,
  onFilters,
  onSelect,
}: {
  nationality: string | null;
  onNationality: (code: string) => void;
  filters: CatalogueFilters;
  onFilters: (f: CatalogueFilters) => void;
  onSelect: (item: PartnerCatalogueItem) => void;
}) {
  const t = useTranslations("partnerPanel.newBooking.catalogue");
  const ts = useTranslations("partnerPanel.services");
  const locale = useLocale() as Locale;
  const { data } = useNationality();
  const q = useDebounced(filters.q, 300);
  const group = data?.countries.find((c) => c.code === nationality)?.group;

  const meta = useQuery({ queryKey: ["meta", locale], queryFn: ({ signal }) => api.meta({ locale, signal }), staleTime: 60 * 60_000 });
  const query = usePartnerQuery(
    ["catalogue", filters.service, nationality, filters.destination, q, filters.date],
    (o) =>
      api.partnerCatalogue(
        { service: filters.service, nationality: nationality ?? "", destination: filters.destination || undefined, q: q.trim() || undefined, date: filters.date || undefined },
        o,
      ),
    Boolean(nationality),
  );
  const catalog = filters.service !== "transfers" ? meta.data?.destinations.find((d) => d.slug === filters.destination && d.catalog_url) : undefined;
  const set = (patch: Partial<CatalogueFilters>) => onFilters({ ...filters, ...patch });

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-3 rounded-card bg-partner-100 p-4 md:grid-cols-[minmax(0,320px)_minmax(0,1fr)] md:items-center">
        <NationalityCombobox
          id="nb-nationality"
          label={t("nationality")}
          hideLabel
          countries={data?.countries ?? []}
          value={nationality}
          onChange={(c) => c && onNationality(c)}
          suggestions={[nationality]}
          describedBy="nb-nationality-text"
          required
        />
        <div id="nb-nationality-text">
          <p className="flex flex-wrap items-center gap-2 font-semibold text-ink-900">
            {t("nationality")}
            {group && <span className="rounded-pill bg-partner-600 px-2.5 py-0.5 text-xs font-semibold text-white">{t("group", { group: group.name })}</span>}
          </p>
          <p className="text-xs text-ink-700">{t("nationalityText")}</p>
        </div>
      </div>

      <div role="tablist" aria-label={t("servicesLabel")} className="grid grid-cols-3 gap-2.5 lg:grid-cols-6">
        {SERVICES.map((s) => {
          const active = s === filters.service;
          const Icon = SERVICE_ICONS[s];
          return (
            <button
              key={s}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => set({ service: s })}
              className={cn(
                "flex min-h-[84px] flex-col items-start justify-between gap-2 rounded-image border p-2 text-start text-[11.5px] font-semibold leading-tight sm:p-3 sm:text-[13px] transition-colors",
                active ? "border-partner-600 bg-partner-600 text-white" : "border-ink-300 bg-white text-ink-900 hover:bg-partner-100",
              )}
            >
              <Icon className={cn("size-[22px]", !active && "text-partner-600")} aria-hidden />
              {ts(s)}
            </button>
          );
        })}
      </div>

      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_200px_180px]">
        <div className="relative">
          <label htmlFor="nb-q" className="sr-only">
            {t("search", { service: ts(filters.service).toLowerCase() })}
          </label>
          <Search className="pointer-events-none absolute start-3 top-1/2 size-5 -translate-y-1/2 text-ink-500" aria-hidden />
          <Input id="nb-q" type="search" className="bg-white ps-10" placeholder={t("search", { service: ts(filters.service).toLowerCase() })} value={filters.q} onChange={(e) => set({ q: e.target.value })} />
        </div>
        {filters.service !== "transfers" ? (
          <Select aria-label={t("destination")} appearance="outline" leading={<MapPin aria-hidden />} value={filters.destination} onChange={(e) => set({ destination: e.target.value })}>
            <option value="">{t("allDestinations")}</option>
            {(meta.data?.destinations ?? []).map((d) => (
              <option key={d.slug} value={d.slug}>
                {d.name}
              </option>
            ))}
          </Select>
        ) : (
          <span className="hidden md:block" />
        )}
        <div className="relative">
          <label htmlFor="nb-date" className="sr-only">
            {t("date")}
          </label>
          <CalendarDays className="pointer-events-none absolute start-3 top-1/2 size-5 -translate-y-1/2 text-ink-500" aria-hidden />
          <Input id="nb-date" type="date" className="bg-white ps-10" value={filters.date} onChange={(e) => set({ date: e.target.value })} />
        </div>
      </div>

      {catalog && (
        <Link href={`/destinations/${filters.destination}/catalog`} target="_blank" className="inline-flex items-center gap-2 self-start text-sm font-semibold text-partner-600 hover:underline">
          <FileDown className="size-4" aria-hidden /> {t("catalog", { name: catalog.name })}
        </Link>
      )}

      {!nationality ? (
        <p className="rounded-card bg-white p-6 text-center text-ink-700">{t("chooseNationality")}</p>
      ) : (
        <PartnerData query={query} skeleton="h-96">
          {(items) =>
            items.length ? (
              <ul className="flex flex-col gap-4" aria-live="polite" aria-busy={query.isFetching || undefined}>
                {filters.service === "accommodation"
                  ? byProperty(items).map((rooms) => <PropertyGroup key={rooms[0].room!.building.id} rooms={rooms} onSelect={onSelect} />)
                  : items.map((item) => <ProductCard key={`${item.product_type}-${item.id}`} item={item} onSelect={onSelect} />)}
              </ul>
            ) : (
              <p className="rounded-card bg-white p-6 text-center text-ink-700">{t("empty")}</p>
            )
          }
        </PartnerData>
      )}

      {filters.service === "accommodation" && (
        <p className="flex items-start gap-2 rounded-card border border-ink-100 bg-white p-3 text-sm text-ink-700">
          <Info className="mt-0.5 size-4 shrink-0 text-primary-700" aria-hidden /> {t("accommodationNote")}
        </p>
      )}
    </div>
  );
}

/** Rooms of the catalogue grouped by property, in the order they come. */
function byProperty(items: PartnerCatalogueItem[]): PartnerCatalogueItem[][] {
  const groups = new Map<number, PartnerCatalogueItem[]>();
  for (const item of items) {
    if (!item.room) continue;
    const id = item.room.building.id;
    groups.set(id, [...(groups.get(id) ?? []), item]);
  }
  return [...groups.values()];
}

/** Free cancellation and the partner release period: the conditions of a product or property. */
export function ConditionChips({ item }: { item: Pick<PartnerCatalogueItem, "free_cancellation_hours" | "release_days" | "release_hours"> }) {
  const t = useTranslations("partnerPanel.newBooking.catalogue");
  return (
    <>
      {item.free_cancellation_hours != null && (
        <Chip icon={<CircleCheck aria-hidden />} tone="success">
          {t("freeCancellation", { hours: item.free_cancellation_hours })}
        </Chip>
      )}
      {item.release_days != null && (
        <Chip icon={<CalendarClock aria-hidden />} tone="warning">
          {item.release_hours && item.release_hours % 24 ? t("releaseHours", { count: item.release_hours }) : t("releaseDays", { count: item.release_days })}
        </Chip>
      )}
    </>
  );
}

function Fact({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <li className="inline-flex items-center gap-1.5 text-[13px] text-ink-700">
      <Icon className="size-3.5 shrink-0 text-ink-500" aria-hidden />
      {children}
    </li>
  );
}

/** Customer price struck, partner price and commission of an item. */
function ItemPrice({ item }: { item: PartnerCatalogueItem }) {
  const t = useTranslations("partnerPanel.newBooking.catalogue");
  const tb = useTranslations("booking");
  const { format } = useCurrency();
  const unit = item.price_unit === "per_unit" && item.unit_label ? tb("perUnit", { unit: item.unit_label }) : item.room?.pricing_mode === "per_person" ? t("unit.per_person_night") : item.price_unit ? t(`unit.${unitKey(item.price_unit)}`) : "";
  return (
    <div className="flex flex-col items-start sm:items-end sm:text-end">
      {item.commission.percent > 0 && (
        <p className="text-xs text-ink-500">
          {t("customerPrice")} <s>{format(item.customer_price, { decimals: true })}</s>
        </p>
      )}
      <p className="whitespace-nowrap">
        <span className="text-xs text-ink-500">{item.price_basis === "from" ? t("from") : t("partnerPrice")}</span>{" "}
        <span className="text-2xl font-bold tabular-nums text-partner-600">{format(item.partner_price, { decimals: true })}</span>
      </p>
      {unit && <p className="mb-1 text-xs text-ink-500">{unit}</p>}
      <CommissionPill percent={item.commission.percent} />
    </div>
  );
}

/** Trip, Nile trip, package or transfer: photo, facts, features, conditions and partner price. */
function ProductCard({ item, onSelect }: { item: PartnerCatalogueItem; onSelect: (item: PartnerCatalogueItem) => void }) {
  const t = useTranslations("partnerPanel.newBooking.catalogue");
  const tc = useTranslations("card");
  const duration = item.days && item.days > 1 ? (item.nights ? tc("daysNights", { days: item.days, nights: item.nights }) : tc("days", { days: item.days })) : item.duration_hours ? tc("hours", { hours: item.duration_hours }) : null;
  const types = item.booking_types.length > 1 ? t("privateOrGroup") : item.booking_types[0] ? t(item.booking_types[0] === "private" ? "privateOnly" : "groupOnly") : null;
  const place = item.route.length > 1 ? item.route.join(" → ") : item.subtitle;
  return (
    <li className="flex flex-col overflow-hidden rounded-card border border-ink-100 bg-white shadow-card sm:flex-row sm:items-center sm:gap-4 sm:p-3.5">
      {item.cover_image ? (
        <span className="relative h-40 w-full shrink-0 overflow-hidden bg-partner-100 sm:h-[132px] sm:w-44 sm:rounded-image">
          <AppImage src={item.cover_image} alt="" fill sizes="(min-width: 640px) 176px, 100vw" className="object-cover" />
        </span>
      ) : (
        <span className="m-3.5 mb-0 grid size-14 shrink-0 place-items-center rounded-image bg-partner-100 text-partner-600 sm:m-0">
          <Car className="size-6" aria-hidden />
        </span>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-2 p-3.5 sm:p-0">
        <h3 className="text-[17px] font-bold leading-snug text-ink-900">{item.title}</h3>
        <p className="text-sm text-ink-700">{[place, item.badge ? t(`badge.${badgeKey(item.badge)}`) : null, item.price_basis === "date" ? (item.season ?? t("basePrice")) : null].filter(Boolean).join(" · ")}</p>
        <ul className="flex flex-wrap gap-x-3.5 gap-y-1">
          {duration && <Fact icon={Clock}>{duration}</Fact>}
          {types && <Fact icon={Users}>{types}</Fact>}
          {item.max_persons != null && <Fact icon={UserRoundCheck}>{t("maxPersons", { count: item.max_persons })}</Fact>}
        </ul>
        <div className="flex flex-wrap gap-1.5 empty:hidden">
          {item.features.map((f) => (
            <Chip key={f.code} tone="feature" icon={<AmenityIcon icon={f.icon} />}>
              {f.label}
            </Chip>
          ))}
          <ConditionChips item={item} />
        </div>
      </div>
      <div className="flex items-end justify-between gap-3 px-3.5 pb-3.5 sm:flex-col sm:p-0">
        <ItemPrice item={item} />
        <Button variant="partner" onClick={() => onSelect(item)} aria-label={t("selectAria", { title: item.title })}>
          {t("select")}
        </Button>
      </div>
    </li>
  );
}

/** A property with its rooms: each room has its capacity, meal plans and partner price, and opens the booking form. */
function PropertyGroup({ rooms, onSelect }: { rooms: PartnerCatalogueItem[]; onSelect: (item: PartnerCatalogueItem) => void }) {
  const t = useTranslations("partnerPanel.newBooking.catalogue");
  const { format } = useCurrency();
  const b = rooms[0].room!.building;
  return (
    <li className="overflow-hidden rounded-card border border-ink-100 bg-white shadow-card" data-testid="partner-property">
      <div className="flex flex-col sm:flex-row sm:items-center sm:gap-4 sm:p-3.5">
        <span className="relative h-40 w-full shrink-0 overflow-hidden bg-partner-100 sm:h-[132px] sm:w-[200px] sm:rounded-image">
          <AppImage src={b.image} alt="" fill sizes="(min-width: 640px) 200px, 100vw" className="object-cover" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-2 p-3.5 sm:p-0">
          <h3 className="flex flex-wrap items-center gap-x-2 text-lg font-bold leading-snug text-ink-900">
            {b.name} <PropertyStars stars={b.stars} />
          </h3>
          <p className="flex items-start gap-1.5 text-[13px] text-ink-700">
            <MapPin className="mt-0.5 size-3.5 shrink-0 text-ink-500" aria-hidden />
            {[rooms[0].subtitle, t(`propertyType.${b.type as "hotel"}`), b.address].filter(Boolean).join(" · ")}
          </p>
          <div className="flex flex-wrap gap-1.5 empty:hidden">
            {b.amenities.map((a) => (
              <Chip key={a.code} tone="feature" icon={<AmenityIcon icon={a.icon} />}>
                {a.label}
              </Chip>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <ConditionChips item={rooms[0]} />
            <Chip>{b.taxes_included ? t("taxesIncluded") : t("taxesExtra")}</Chip>
          </div>
        </div>
      </div>
      <div className="bg-sand-50 p-3.5">
        <h4 className="mb-2 text-[13px] font-semibold text-ink-700">{t("roomsCount", { count: rooms.length })}</h4>
        <ul className="flex flex-col gap-2">
          {rooms.map((item) => {
            const r = item.room!;
            return (
              <li key={item.id} className="flex flex-col gap-3 rounded-image border border-ink-100 bg-white p-2.5 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="relative h-[70px] w-[92px] shrink-0 overflow-hidden rounded-control bg-partner-100">
                    {item.cover_image && <AppImage src={item.cover_image} alt="" fill sizes="92px" className="object-cover" />}
                  </span>
                  <div className="flex min-w-0 flex-col gap-1">
                    <h5 className="text-[15px] font-bold leading-snug text-ink-900">{r.name}</h5>
                    <ul className="flex flex-wrap gap-x-3 gap-y-0.5">
                      <Fact icon={Users}>{t("capacity", { adults: r.max_adults, children: r.max_children })}</Fact>
                      {r.beds != null && r.beds > 0 && <Fact icon={BedDouble}>{t("beds", { count: r.beds })}</Fact>}
                      {r.size_m2 != null && r.size_m2 > 0 && <Fact icon={Maximize2}>{r.size_m2} m²</Fact>}
                    </ul>
                    {r.meal_plans.length > 0 && (
                      <p className="flex items-start gap-1.5 text-xs font-semibold text-success">
                        <Coffee className="mt-px size-3.5 shrink-0" aria-hidden />
                        {r.meal_plans.map((m) => (m.included ? t("mealIncluded", { name: m.name }) : `${m.name} +${format(m.adult_price)}`)).join(" · ")}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-end justify-between gap-3 sm:items-center">
                  <ItemPrice item={item} />
                  <Button variant="partner" onClick={() => onSelect(item)} aria-label={t("selectAria", { title: item.title })}>
                    {t("select")}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </li>
  );
}

const badgeKey = (b: string) => (["best_seller", "popular", "great_value"].includes(b) ? (b as "popular") : "popular");

function unitKey(unit: string): "per_person" | "per_unit" | "per_night" | "per_vehicle" | "other" {
  return ["per_person", "per_unit", "per_night", "per_vehicle"].includes(unit) ? (unit as "per_person") : "other";
}
