"use client";

import { FavouriteButton } from "@/components/account/FavouriteButton";
import { AppImage } from "@/components/ui/AppImage";
import { Badge, BadgeIcons } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import type { PropertySummary, RoomSummary } from "@/lib/api/types";
import { Price } from "@/lib/currency";
import { cn } from "@/lib/utils";
import { AmenityIcon } from "./AmenityIcon";
import { Award, ArrowRight, CalendarDays, Check, ChevronLeft, ChevronRight, Flame, Images, MapPin, Star, ThumbsUp, Users } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { noon, recommendedRoom, stayPrice } from "./property";
import { ReviewScore } from "./ReviewScore";

/** Inline star icons of a property (with an accessible "N stars"). */
export function PropertyStars({ stars, className }: { stars: number; className?: string }) {
  const t = useTranslations("room");
  if (stars <= 0) return null;
  return (
    <span className={cn("inline-flex shrink-0", className)} role="img" aria-label={t("stars", { count: stars })}>
      {Array.from({ length: stars }, (_, i) => (
        <Star key={i} className="size-4 fill-gold-500 text-gold-500" aria-hidden />
      ))}
    </span>
  );
}

/**
 * Property card of the Accommodation page: the "row" of the list (PropertyRow, Penpot "PropertyCard") or the "tile"
 * next to the map.
 */
export function PropertyCard({
  property: p,
  nights,
  party,
  query,
  onShowMap,
  variant = "row",
  className,
}: {
  property: PropertySummary;
  nights?: number;
  party: { adults: number; children: number };
  query: Record<string, string>;
  onShowMap?: (slug: string) => void;
  /** "tile": the vertical card next to the map (Figma "Accommodation listing · Map view", 126:30934), no rooms list. */
  variant?: "row" | "tile";
  className?: string;
}) {
  const t = useTranslations("property");
  const tr = useTranslations("room");
  const guests = party.adults + party.children;
  const rec = recommendedRoom(p.rooms, guests);
  const sameTypeLeft = rec ? p.rooms.filter((r) => r.available !== false && r.room_type === rec.room_type).length : 0;
  const partyText = t("party", { adults: party.adults, children: party.children });
  const href = { pathname: `/buildings/${p.slug}`, query };
  const recDetails = rec ? [rec.bed_label, rec.size_m2 ? `${rec.size_m2} m²` : null, rec.view].filter(Boolean).join(" · ") : "";
  const taxLine = (perNight: number, perPerson: boolean) => (
    <p className="text-xs text-ink-700">
      <Price amount={perNight} /> {perPerson ? t("perPersonNight") : tr("perNight")} ·{" "}
      {p.taxes_included ? t("taxesIncluded") : p.tax_per_night ? <>+ <Price amount={p.tax_per_night} decimals /> {t("taxPerNight")}</> : tr("taxNotIncluded")}
    </p>
  );

  const fav = (rec ?? p.rooms[0]) && <FavouriteButton kind="room" item={(rec ?? p.rooms[0])!} />;
  const priceBlock = rec && nights ? (
    <>
      <p className="text-xs text-ink-700">{t("staySummary", { nights, party: partyText })}</p>
      <p><Price amount={stayPrice(rec, nights, guests)} className="font-display text-[28px] font-semibold leading-9 text-ink-900" /></p>
      {rec.stay_price != null ? (
        <p className="text-xs text-ink-700">
          <Price amount={rec.stay_price / nights} decimals /> {t("avgPerNight")} ·{" "}
          {p.taxes_included ? t("taxesIncluded") : p.tax_per_night ? <>+ <Price amount={p.tax_per_night} decimals /> {t("taxPerNight")}</> : tr("taxNotIncluded")}
        </p>
      ) : (
        taxLine(rec.price_per_night, rec.pricing_mode === "per_person")
      )}
    </>
  ) : (rec?.price_per_night ?? p.from_price) != null ? (
    <>
      <p className="text-ink-700">
        <span className="text-xs">{t("from")}</span>{" "}
        <Price amount={(rec?.price_per_night ?? p.from_price)!} className="font-display text-[28px] font-semibold leading-9 text-ink-900" />{" "}
        <span className="text-xs">/ {t("night")}</span>
      </p>
      <p className="text-xs text-ink-700">{p.taxes_included ? t("taxesIncluded") : p.tax_per_night ? <>+ <Price amount={p.tax_per_night} decimals /> {t("taxPerNight")}</> : tr("taxNotIncluded")}</p>
    </>
  ) : null;
  const recommended = (
    <div className="mt-3 border-s-2 border-ink-100 ps-4 text-sm" data-testid="recommended-room">
      {rec ? (
        <>
          <p className="text-ink-500">{t("recommendedFor", { party: partyText })}</p>
          <p className="mt-0.5 font-semibold text-ink-900">{rec.name}</p>
          {recDetails && <p className="text-ink-700">{recDetails}</p>}
          <ul className="mt-1 flex flex-col gap-0.5">
            {rec.free_cancellation && (
              <li className="inline-flex items-center gap-1.5 text-success"><Check className="size-4 shrink-0" aria-hidden />{tr("freeCancellation")}</li>
            )}
            {rec.breakfast_included && (
              <li className="inline-flex items-center gap-1.5 text-success"><Check className="size-4 shrink-0" aria-hidden />{tr("breakfastIncluded")}</li>
            )}
          </ul>
          {rec.few_left && <p className="mt-0.5 font-medium text-error">{t("onlyLeft", { count: Math.max(1, sameTypeLeft) })}</p>}
        </>
      ) : (
        <p className="font-medium text-error">{t("noneAvailable")}</p>
      )}
    </div>
  );
  const badges = (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <span className="inline-flex h-7 items-center rounded-control bg-brand-100 px-2.5 text-xs font-semibold text-brand-700">{p.type_label}</span>
      {p.free_cancellation_hours != null && <Badge tone="success" icon={BadgeIcons.freeCancellation}>{tr("freeCancellation")}</Badge>}
    </div>
  );
  const showMap = onShowMap && p.lat != null && p.lng != null && (
    <button type="button" className="font-medium text-primary-700 underline underline-offset-2 hover:text-ink-900" onClick={() => onShowMap(p.slug)}>
      {t("showOnMap")}
    </button>
  );

  if (variant === "tile") {
    return (
      <article className={cn("overflow-hidden rounded-card border border-ink-100 bg-white shadow-card", className)} data-testid="property-row" aria-labelledby={`property-${p.id}`}>
        <div className="relative h-[190px] bg-ink-100">
          <AppImage src={p.image.url} alt={p.image.alt} fill sizes="(min-width: 1024px) 320px, 100vw" className="object-cover" />
          {fav}
        </div>
        <div className="p-4">
          <h3 id={`property-${p.id}`} className="flex flex-wrap items-center gap-x-2 gap-y-1 font-display text-[22px] font-semibold leading-7 text-ink-900">
            <Link href={href} className="hover:underline">{p.name}</Link>
            <PropertyStars stars={p.stars} />
          </h3>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-700">
            <MapPin className="size-4 shrink-0 text-ink-900" aria-hidden />
            <span className="font-medium text-ink-900 underline underline-offset-2">{p.location}</span>
            {showMap}
          </p>
          {p.address && p.address !== p.location && <p className="mt-1 text-sm text-ink-700">{p.address}</p>}
          {badges}
          {recommended}
          {p.google?.rating != null && <ReviewScore rating={p.google.rating} total={p.google.total} align="start" className="mt-3" />}
          <div className="mt-3">{priceBlock}</div>
          <Link href={{ ...href, hash: "availability" }} className={buttonClasses("cta", "md", "mt-3 h-12 w-full")}>
            {t("seeAvailability")}
            <ArrowRight className="size-5 rtl:rotate-180" aria-hidden />
          </Link>
        </div>
      </article>
    );
  }

  return <PropertyRow property={p} nights={nights} party={party} query={query} rec={rec} fav={fav} onShowMap={onShowMap} className={className} />;
}

const BADGES = {
  best_seller: { icon: Award, className: "bg-brand-500" },
  popular: { icon: Flame, className: "bg-[#e5484d]" },
  great_value: { icon: ThumbsUp, className: "bg-success" },
} as const;

/** Photo of the row card with its badge, favourite, "1/N" counter and prev / next arrows (shown on hover from md up). */
function PhotoCarousel({ property: p, fav }: { property: PropertySummary; fav: ReactNode }) {
  const t = useTranslations("accommodation");
  const photos = p.photos?.length ? p.photos : [p.image];
  const [index, setIndex] = useState(0);
  const badge = p.card_badge ? BADGES[p.card_badge] : null;
  const step = (d: number) => setIndex((i) => (i + d + photos.length) % photos.length);
  const arrow = "absolute top-1/2 z-10 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink-900 shadow-card transition hover:bg-white focus-visible:opacity-100 md:opacity-0 md:group-hover:opacity-100";
  return (
    <div className="group relative h-[200px] shrink-0 overflow-hidden rounded-image bg-ink-100 md:h-auto md:min-h-[236px] md:w-[240px] lg:min-h-[220px] lg:w-[300px]">
      <AppImage src={photos[index].url} alt={photos[index].alt} fill sizes="(min-width: 1024px) 300px, (min-width: 768px) 240px, 100vw" className="object-cover" />
      {badge && p.card_badge && (
        <span className={cn("absolute start-2.5 top-2.5 z-10 inline-flex h-7 items-center gap-1.5 rounded-pill px-2.5 text-xs font-semibold text-white shadow-card", badge.className)}>
          <badge.icon className="size-3.5" aria-hidden />
          {t(`badge.${p.card_badge}`)}
        </span>
      )}
      {fav}
      {photos.length > 1 && (
        <>
          <button type="button" className={cn(arrow, "start-2.5")} onClick={() => step(-1)} aria-label={t("prevPhoto")}><ChevronLeft className="size-[18px] rtl:rotate-180" aria-hidden /></button>
          <button type="button" className={cn(arrow, "end-2.5")} onClick={() => step(1)} aria-label={t("nextPhoto")}><ChevronRight className="size-[18px] rtl:rotate-180" aria-hidden /></button>
        </>
      )}
      <span className="absolute bottom-2.5 end-2.5 z-10 inline-flex h-6 items-center gap-1 rounded-lg bg-ink-900/70 px-2 text-xs font-medium text-white" aria-live="polite">
        <Images className="size-3.5" aria-hidden />
        {t("photoCount", { index: index + 1, total: photos.length })}
      </span>
    </div>
  );
}

/**
 * Row card of the Accommodation page (Penpot "PropertyCard / desktop · tablet · mobile"): photo carousel | name,
 * stars and type, location, Google rating, top amenities, then the stay, the "From" nightly price and "View rooms".
 * The photo stacks on top below md.
 */
function PropertyRow({ property: p, nights, party, query, rec, fav, onShowMap, className }: {
  property: PropertySummary;
  nights?: number;
  party: { adults: number; children: number };
  query: Record<string, string>;
  rec: RoomSummary | null;
  fav: ReactNode;
  onShowMap?: (slug: string) => void;
  className?: string;
}) {
  const t = useTranslations("accommodation");
  const tp = useTranslations("property");
  const tr = useTranslations("room");
  const format = useFormatter();
  const href = { pathname: `/buildings/${p.slug}`, query };
  const perPerson = rec?.pricing_mode === "per_person";
  const amount = rec?.price_per_night ?? p.from_price;
  const amenities = p.amenity_items ?? p.amenities.map((label) => ({ label, icon: "check" }));
  const stay = nights && query.check_in && query.check_out
    ? `${format.dateTimeRange(noon(query.check_in), noon(query.check_out), { day: "numeric", month: "short", year: "numeric" })} (${t("nights", { count: nights })})`
    : null;
  const meta = "inline-flex items-center gap-1.5 text-[13px] text-ink-700";

  return (
    <article className={cn("flex flex-col gap-3.5 rounded-card border border-ink-100 bg-white p-3 shadow-card md:flex-row md:gap-5", className)} data-testid="property-card" aria-labelledby={`property-${p.id}`}>
      <PhotoCarousel property={p} fav={fav} />

      <div className="flex min-w-0 flex-1 flex-col gap-3 md:py-1">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
          <div className="flex min-w-0 flex-col gap-1.5">
            <h3 id={`property-${p.id}`} className="text-[19px] font-bold leading-tight text-ink-900 md:text-[22px]">
              <Link href={href} className="hover:underline">{p.name}</Link>
            </h3>
            <p className="flex flex-wrap items-center gap-2 text-[13px] text-ink-700">
              <PropertyStars stars={p.stars} />
              {p.stars > 0 ? `${p.stars}★ ${p.type_label}` : p.type_label}
            </p>
            <p className={cn(meta, "flex-wrap")}>
              <MapPin className="size-3.5 shrink-0" aria-hidden />
              <span>{p.address || p.location}</span>
              {onShowMap && p.lat != null && p.lng != null && (
                <button type="button" className="font-semibold text-primary-700 hover:underline max-lg:hidden" onClick={() => onShowMap(p.slug)}>· {tp("showOnMap")}</button>
              )}
            </p>
          </div>
          {p.google?.rating != null && (
            <span className="inline-flex h-8 shrink-0 items-center gap-1 self-start rounded-lg border border-ink-300 bg-white px-2.5" aria-label={tp("scoreLabel", { score: p.google.rating })}>
              <Star className="size-3.5 fill-gold-500 text-gold-500" aria-hidden />
              <span className="text-sm font-bold text-ink-900">{p.google.rating.toFixed(1)}</span>
              <span className="text-xs text-ink-500">{t("reviewsCount", { count: p.google.total })}</span>
            </span>
          )}
        </div>

        {amenities.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {amenities.slice(0, 4).map((a, i) => (
              <li key={a.label} className={cn("inline-flex h-7 items-center gap-1.5 rounded-lg bg-ink-100 px-2.5 text-xs font-medium text-ink-900", i === 3 && "max-sm:hidden")}>
                <AmenityIcon icon={a.icon} className="size-3.5" />
                {a.label}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-auto flex flex-col gap-3 border-t border-ink-100 pt-3 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-col gap-1">
            {stay && (
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-ink-700">
                <span className={meta}><CalendarDays className="size-3.5" aria-hidden />{stay}</span>
                <span className="text-ink-300 max-lg:hidden" aria-hidden>|</span>
                <span className={meta}><Users className="size-3.5" aria-hidden />{tp("party", party)}</span>
              </p>
            )}
            {amount != null && (
              <p className="flex flex-wrap items-baseline gap-x-1.5 text-[13px] text-ink-700">
                <span className="text-ink-500">{t("fromCap")}</span>
                <Price amount={amount} className="text-[28px] font-extrabold leading-9 text-brand-500" />
                <span>{perPerson ? t("perPersonNight") : t("perRoomNight")}</span>
              </p>
            )}
            {rec ? (
              <>
                {p.free_cancellation_hours != null && (
                  <p className="inline-flex items-center gap-1 text-[13px] font-medium text-success"><Check className="size-3.5" strokeWidth={2.5} aria-hidden />{tr("freeCancellation")}</p>
                )}
                {rec.few_left && <p className="text-[13px] font-medium text-error">{tp("onlyLeft", { count: Math.max(1, p.rooms.filter((r) => r.available !== false && r.room_type === rec.room_type).length) })}</p>}
              </>
            ) : (
              <p className="text-[13px] font-medium text-error">{tp("noneAvailable")}</p>
            )}
          </div>
          <Link href={{ ...href, hash: "availability" }} className={buttonClasses("primary", "md", "h-11 shrink-0 max-md:w-full")}>
            {t("viewRooms")}
            <ChevronRight className="size-[18px] rtl:rotate-180" aria-hidden />
          </Link>
        </div>
      </div>
    </article>
  );
}
