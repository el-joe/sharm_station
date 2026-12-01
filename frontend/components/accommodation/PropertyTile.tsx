"use client";

import { FavouriteButton } from "@/components/account/FavouriteButton";
import { AppImage } from "@/components/ui/AppImage";
import { buttonClasses } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import type { PropertySummary } from "@/lib/api/types";
import { Price } from "@/lib/currency";
import { cn } from "@/lib/utils";
import { ArrowRight, BedDouble, Check, MapPin } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { PropertyStars } from "./PropertyCard";
import { recommendedRoom, reviewWord, tileFromPrice } from "./property";

/**
 * Compact property card (Figma "Accommodation/PropertyTile", 2108:36080) for the home and destination rows. It only
 * leads to the property (name and "See availability"): rooms are chosen in the property's Availability table.
 */
export function PropertyTile({ property: p, className }: { property: PropertySummary; className?: string }) {
  const t = useTranslations("property");
  const tr = useTranslations("room");
  const format = useFormatter();
  const rating = p.google?.rating ?? null;
  const fav = recommendedRoom(p.rooms, 2) ?? p.rooms[0];
  const href = `/buildings/${p.slug}`;
  const from = tileFromPrice(p.rooms, p.from_price);
  return (
    <article className={cn("flex flex-col overflow-hidden rounded-card border border-ink-100 bg-white shadow-card", className)} data-testid="property-tile" aria-labelledby={`tile-${p.id}`}>
      <div className="relative h-[200px] shrink-0 bg-ink-100">
        <AppImage src={p.image.url} alt={p.image.alt} fill sizes="(min-width: 1024px) 300px, (min-width: 640px) 50vw, 100vw" className="object-cover" />
        {fav && <FavouriteButton kind="room" item={fav} />}
        {rating != null && (
          <p className="absolute bottom-3 start-3 grid size-9 place-items-center rounded-[8px] rounded-bl-none bg-primary-700 text-sm font-semibold text-white">
            <span className="sr-only">{t("scoreLabel", { score: format.number(rating, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) })}</span>
            <span aria-hidden>{format.number(rating, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</span>
          </p>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-700">{[p.type_label, p.location].filter(Boolean).join(" · ")}</p>
        <h3 id={`tile-${p.id}`} className="font-display text-xl font-semibold leading-7 text-ink-900">
          <Link href={href} className="hover:underline">{p.name}</Link>
        </h3>
        <p className="flex flex-wrap items-center gap-x-2 text-sm text-ink-700">
          <PropertyStars stars={p.stars} />
          {rating != null && <span>{t("tileReviews", { word: t(`review.${reviewWord(rating)}`), count: p.google?.total ?? 0 })}</span>}
        </p>
        {(p.address || p.location) && (
          <p className="flex items-center gap-1.5 text-sm text-ink-700"><MapPin className="size-4 shrink-0" aria-hidden /><span className="truncate">{p.address || p.location}</span></p>
        )}
        <p className="flex items-center gap-1.5 text-sm text-ink-700">
          <BedDouble className="size-4 shrink-0" aria-hidden />
          {t("roomTypesRooms", { types: p.room_types.length || new Set(p.rooms.map((r) => r.room_type)).size, rooms: p.rooms_count })}
        </p>
        {p.free_cancellation_hours != null && (
          <p className="flex items-center gap-1.5 text-sm text-success"><Check className="size-4 shrink-0" aria-hidden />{tr("freeCancellation")}</p>
        )}
        <div className="mt-auto pt-3">
          {from && (
            <>
              <p className="text-sm text-ink-700">
                {t("from")} <Price amount={from.amount} className="font-display text-[26px] font-semibold leading-8 text-ink-900" /> {from.perPerson ? t("perPersonNight") : `/ ${t("night")}`}
              </p>
              <p className="text-xs text-ink-700">
                {p.taxes_included ? tr("taxIncluded") : p.tax_per_night ? <>+ <Price amount={p.tax_per_night} decimals /> {t("taxPerNight")}</> : tr("taxNotIncluded")}
              </p>
            </>
          )}
          <Link href={{ pathname: href, hash: "availability" }} className={buttonClasses("cta", "md", "mt-3 h-12 w-full")} aria-label={t("seeAvailabilityAt", { name: p.name })}>
            {t("seeAvailability")}
            <ArrowRight className="size-5 rtl:rotate-180" aria-hidden />
          </Link>
        </div>
      </div>
    </article>
  );
}
