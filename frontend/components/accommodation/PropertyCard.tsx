"use client";

import { FavouriteButton } from "@/components/account/FavouriteButton";
import { AppImage } from "@/components/ui/AppImage";
import { Badge, BadgeIcons } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import type { PropertySummary } from "@/lib/api/types";
import { Price } from "@/lib/currency";
import { cn } from "@/lib/utils";
import { ArrowRight, Check, MapPin, Star } from "lucide-react";
import { useTranslations } from "next-intl";
import { recommendedRoom, stayPrice } from "./property";
import { PropertyRoomsTable } from "./PropertyRoomsTable";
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
 * Property card of the Accommodation page (Figma "Accommodation/PropertyCard · Desktop", 2073:36039): photo |
 * name, location, type, the room recommended for the party | review score, stay price, "See availability"; then the
 * property's "Room types & prices" list. Below lg the photo stacks on top.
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

  return (
    <article className={cn("rounded-card border border-ink-100 bg-white p-4 shadow-card md:p-5", className)} data-testid="property-card" aria-labelledby={`property-${p.id}`}>
      <div className="grid gap-4 md:grid-cols-[200px_minmax(0,1fr)] lg:grid-cols-[240px_minmax(0,1fr)_220px] lg:gap-5">
        <div className="relative aspect-[16/10] overflow-hidden rounded-image bg-ink-100 md:aspect-auto md:min-h-[200px] lg:aspect-square lg:min-h-0">
          <AppImage src={p.image.url} alt={p.image.alt} fill sizes="(min-width: 1024px) 240px, (min-width: 768px) 200px, 100vw" className="object-cover" />
          {fav}
        </div>

        <div className="min-w-0">
          <h3 id={`property-${p.id}`} className="flex flex-wrap items-center gap-x-2 gap-y-1 font-display text-[22px] font-semibold leading-7 text-ink-900">
            <Link href={href} className="hover:underline">{p.name}</Link>
            <PropertyStars stars={p.stars} />
          </h3>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-700">
            <MapPin className="size-4 shrink-0 text-ink-900" aria-hidden />
            <span className="font-medium text-ink-900 underline underline-offset-2">{p.location}</span>
            {showMap}
            {p.address && p.address !== p.location && <span className="truncate">· {p.address}</span>}
          </p>
          {badges}

          {recommended}
        </div>

        <div className="flex flex-col gap-3 md:col-span-2 lg:col-span-1 lg:items-end lg:justify-between lg:text-end">
          {p.google?.rating != null ? <ReviewScore rating={p.google.rating} total={p.google.total} className="lg:justify-end" /> : <span className="max-lg:hidden" />}
          <div className="flex flex-wrap items-end justify-between gap-3 lg:flex-col lg:items-end lg:gap-1.5">
            <div className="lg:text-end">
              {priceBlock}
            </div>
            <Link href={{ ...href, hash: "availability" }} className={buttonClasses("cta", "md", "h-12 max-lg:w-full sm:max-lg:w-auto")}>
              {t("seeAvailability")}
              <ArrowRight className="size-5 rtl:rotate-180" aria-hidden />
            </Link>
          </div>
        </div>
      </div>

      {p.rooms.length > 0 && <PropertyRoomsTable rooms={p.rooms} nights={nights} guests={guests} chooseHref={{ ...href, hash: "availability" }} />}
    </article>
  );
}
