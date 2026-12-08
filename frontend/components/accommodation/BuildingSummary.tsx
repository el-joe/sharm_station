import { FavouriteButton } from "@/components/account/FavouriteButton";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { buttonClasses } from "@/components/ui/Button";
import { SummaryGallery } from "@/components/ui/PhotoSlider";
import { Link } from "@/i18n/navigation";
import type { Building, MediaImage, RoomSummary } from "@/lib/api/types";
import { Price } from "@/lib/currency";
import { cn } from "@/lib/utils";
import { BedDouble, CircleCheck, Info, MapPin, Moon, Star, Users } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { AmenityIcon } from "./AmenityIcon";
import { noon, recommendedRoom, tileFromPrice } from "./property";

/** Five rating dots, filled to the Google rating (halves rounded). */
function RatingDots({ rating }: { rating: number }) {
  const filled = Math.round(rating * 2) / 2;
  return (
    <span className="inline-flex items-center gap-[3px]" aria-hidden>
      {Array.from({ length: 5 }, (_, i) => (
        <span key={i} className={cn("size-[11px] rounded-full border border-success", i + 1 <= filled ? "bg-success" : i + 0.5 === filled ? "bg-gradient-to-r from-success from-50% to-transparent to-50%" : "bg-success/30")} />
      ))}
    </span>
  );
}

/**
 * Top of the property page (Penpot "Hotel detail — top summary"): gallery with thumbnails beside a summary panel
 * from lg up; stacked below. "View details" scrolls to the overview, "Book now" to the Availability table.
 */
export function BuildingSummary({ building: b, gallery, rooms, stay, cancelHours, crumbs }: {
  building: Building;
  gallery: MediaImage[];
  rooms: RoomSummary[];
  stay: { check_in?: string; check_out?: string; adults: number; children: number; nights?: number };
  cancelHours: number | null;
  crumbs: { label: string; href?: string }[];
}) {
  const t = useTranslations("buildingPage");
  const tc = useTranslations("common");
  const tcard = useTranslations("card");
  const tp = useTranslations("property");
  const tr = useTranslations("room");
  const ta = useTranslations("accommodation");
  const format = useFormatter();
  const rating = b.google?.rating ?? null;
  const fav = recommendedRoom(rooms, stay.adults) ?? rooms[0];
  const from = tileFromPrice(rooms, null);
  const day = (d: string) => format.dateTime(noon(d), { weekday: "short", day: "numeric", month: "short" });
  const cells = stay.check_in && stay.check_out
    ? [{ label: t("essentials.checkIn"), value: day(stay.check_in) }, { label: t("essentials.checkOut"), value: day(stay.check_out) }]
    : [{ label: t("essentials.checkIn"), value: t("essentials.from", { time: b.check_in_from }) }, { label: t("essentials.checkOut"), value: t("essentials.until", { time: b.check_out_until }) }];
  const pill = "inline-flex h-7 items-center gap-1.5 rounded-pill px-2.5 text-xs font-semibold shadow-sm md:h-8 md:text-[13px]";

  return (
    <section className="pt-0 md:pt-6">
      <div className="container-page max-md:hidden">
        <Breadcrumbs className="text-[13px] text-ink-700" label={tc("breadcrumbs")} items={crumbs} />
      </div>
      <div className="grid gap-4 md:container-page md:mt-5 md:gap-5 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-start lg:gap-8 xl:grid-cols-[minmax(0,1fr)_452px]">
        <SummaryGallery photos={gallery}>
          <div className="absolute start-3 top-3 z-10 flex flex-wrap gap-1.5 md:start-4 md:top-4">
            <span className={cn(pill, "bg-primary-700 text-white")}><BedDouble className="size-3.5" aria-hidden />{b.type}</span>
            {b.stars > 0 && (
              <span className={cn(pill, "bg-[#fdf3e1] text-[#8a5a12]")}>
                <span className="inline-flex" aria-hidden>{Array.from({ length: b.stars }, (_, i) => <Star key={i} className="size-3 fill-current" />)}</span>
                {t("summary.stars", { count: b.stars })}
              </span>
            )}
          </div>
          {fav && <FavouriteButton kind="room" item={fav} className="md:end-4 md:top-4" />}
        </SummaryGallery>

        <div className="flex flex-col gap-3 px-4 md:px-0 lg:rounded-card lg:border lg:border-ink-100 lg:bg-white lg:p-6 lg:shadow-raised">
          <Breadcrumbs className="text-[13px] text-ink-700 md:hidden" label={tc("breadcrumbs")} items={crumbs.slice(1)} />
          <h1 className="text-[26px] font-extrabold leading-tight text-ink-900 md:text-[32px]">{b.name}</h1>
          {(b.address || b.location) && (
            <p className="flex items-center gap-1.5 text-sm font-medium text-ink-700 md:text-[15px]"><MapPin className="size-4 shrink-0 text-primary-700" aria-hidden />{b.address || b.location}</p>
          )}
          {rating != null && (
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm" aria-label={tcard("ratingAria", { rating })}>
              <Star className="size-4 fill-brand-500 text-brand-500" aria-hidden />
              <span className="text-[15px] font-extrabold text-ink-900">{format.number(rating, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</span>
              <span className="text-ink-500">({tcard("reviews", { count: b.google?.total ?? 0 })})</span>
              <RatingDots rating={rating} />
            </p>
          )}
          {b.amenity_items.length > 0 && (
            <ul className="flex flex-wrap gap-1.5" aria-label={t("amenities")}>
              {b.amenity_items.slice(0, 5).map((a) => (
                <li key={a.label} className="inline-flex items-center gap-1.5 rounded-lg bg-ink-100 px-2.5 py-1 text-[13px] font-medium text-ink-900">
                  <AmenityIcon icon={a.icon} className="size-3.5 shrink-0 text-primary-700" />{a.label}
                </li>
              ))}
            </ul>
          )}
          <dl className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-[#f3e3cf] bg-sand-50 px-3 py-2.5">
            {cells.map((c) => (
              <div key={c.label} className="flex items-center gap-3">
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">{c.label}</dt>
                  <dd className="text-sm font-bold text-ink-900">{c.value}</dd>
                </div>
                <span aria-hidden className="h-[30px] w-px bg-ink-300" />
              </div>
            ))}
            {stay.nights && (
              <div className="flex items-center gap-1.5 text-sm font-semibold text-ink-900">
                <dt className="sr-only">{t("summary.nightsLabel")}</dt>
                <Moon className="size-4 text-primary-700" aria-hidden /><dd>{t("summary.nights", { count: stay.nights })}</dd>
              </div>
            )}
            <div className="flex items-center gap-1.5 text-sm font-semibold text-ink-900">
              <dt className="sr-only">{t("summary.guestsLabel")}</dt>
              <Users className="size-4 text-primary-700" aria-hidden /><dd>{tp("party", { adults: stay.adults, children: stay.children })}</dd>
            </div>
          </dl>
          {cancelHours != null && (
            <p className="flex items-center gap-1.5 text-[13px] font-semibold text-success"><CircleCheck className="size-4 shrink-0" aria-hidden />{t("summary.freeCancellation", { count: cancelHours })}</p>
          )}
          {from && (
            <div className="border-t border-ink-100 pt-3">
              <p className="flex flex-wrap items-baseline gap-x-1.5">
                <span className="text-[13px] font-medium text-ink-500">{ta("fromCap")}</span>
                <Price amount={from.amount} className="text-[34px] font-extrabold leading-none text-cta-600" />
                <span className="text-[13px] font-medium text-ink-700">{from.perPerson ? ta("perPersonNight") : ta("perRoomNight")}</span>
              </p>
              <p className="mt-1 text-xs text-ink-500">
                {b.taxes_included ? tr("taxIncluded") : b.tax_per_night ? <>+ <Price amount={b.tax_per_night} decimals /> {tp("taxPerNight")}</> : tr("taxNotIncluded")}
              </p>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2.5">
            <Link href="#overview" className={buttonClasses("outline", "md", "h-[50px] px-2")}>
              {tcard("viewDetails")}
              <Info className="size-4 shrink-0" aria-hidden />
            </Link>
            <Link href="#availability" className={buttonClasses("cta", "md", "h-[50px] gap-1.5 px-2")}>
              <BedDouble className="size-[18px] shrink-0" aria-hidden />
              {tcard("bookNow")}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
