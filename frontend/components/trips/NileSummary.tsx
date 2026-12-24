import { FavouriteButton } from "@/components/account/FavouriteButton";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { buttonClasses } from "@/components/ui/Button";
import { PhotoSlider, SummaryGallery } from "@/components/ui/PhotoSlider";
import { Link } from "@/i18n/navigation";
import type { TripSummary } from "@/lib/api/types";
import { Price } from "@/lib/currency";
import { cn } from "@/lib/utils";
import { BedDouble, CalendarDays, Clock, Crown, Flame, Languages, MapPin, Star, TrendingUp, UtensilsCrossed, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { AMENITY_ICONS } from "@/components/accommodation/AmenityIcon";
import { productHref } from "./paths";

/** "50+" style bucket of the bookings of the last 30 days; nothing under five. */
export function bookingsBucket(count: number | null | undefined): number | null {
  return [100, 50, 20, 10, 5].find((b) => (count ?? 0) >= b) ?? null;
}

function useNileFacts(trip: TripSummary) {
  const t = useTranslations("card");
  const duration = trip.days && trip.days > 1
    ? trip.nights ? t("daysNights", { days: trip.days, nights: trip.nights }) : t("days", { days: trip.days })
    : t("hours", { hours: trip.duration_hours ?? 0 });
  const c = trip.cruise;
  const route = c?.from && c.to ? `${c.from} – ${c.to}` : trip.destination.name;
  const chips: { Icon: LucideIcon; label: string }[] = [
    ...(c?.cabin ? [{ Icon: BedDouble, label: c.cabin }] : []),
    ...(c?.meal ? [{ Icon: UtensilsCrossed, label: c.meal }] : []),
    ...(trip.guide_languages?.length ? [{ Icon: Languages, label: t("guide", { language: trip.guide_languages[0] }) }] : []),
    ...(trip.card_features ?? []).map((f) => ({ Icon: AMENITY_ICONS[f.icon] ?? AMENITY_ICONS.check, label: f.label })),
  ];
  return { duration, route, chips };
}

/** Photo overlays: "Nile cruise" + "5★ Luxury" pills, the admin highlight ribbon and the favourite heart. */
function NileOverlays({ trip, large }: { trip: TripSummary; large?: boolean }) {
  const t = useTranslations("card");
  const stars = trip.cruise?.stars;
  const highlight = trip.card_badge ?? (trip.badges.includes("best_seller") || trip.card_badge_text ? "best_seller" : null);
  const HighlightIcon = highlight === "popular" ? Flame : Crown;
  const pill = cn("inline-flex items-center gap-1.5 rounded-pill px-2.5 font-semibold shadow-sm", large ? "h-8 text-[13px]" : "h-7 text-xs");
  return (
    <>
      <div className={cn("absolute start-3 top-3 z-10 flex flex-wrap gap-1.5", large && "md:start-4 md:top-4")}>
        <span className={cn(pill, "bg-brand-500 text-white")}><Crown className="size-3.5" aria-hidden />{t("nileCruise")}</span>
        {stars ? <span className={cn(pill, "bg-[#fdf3e1] text-[#8a5a12]")}>{t("cruiseStars", { count: stars })}</span> : null}
      </div>
      {highlight && (
        <span className="absolute bottom-3 start-3 z-10 inline-flex h-7 items-center gap-1.5 rounded-pill bg-gold-500 px-3 text-xs font-bold uppercase tracking-wide text-white shadow-sm">
          <HighlightIcon className="size-4" aria-hidden />
          {trip.card_badge_text || t(highlight === "popular" ? "popular" : "bestSeller")}
        </span>
      )}
      <FavouriteButton kind="trip" item={trip} className={large ? "md:end-4 md:top-4" : undefined} />
    </>
  );
}

/** Title, route and duration, rating, bookings trend, chips, price and the two buttons. */
function NileInfo({ trip, page }: { trip: TripSummary; page?: boolean }) {
  const t = useTranslations("card");
  const { duration, route, chips } = useNileFacts(trip);
  const href = productHref(trip);
  const trend = bookingsBucket(trip.recent_bookings);
  const Title = page ? "h1" : "h3";
  return (
    <>
      <Title className={cn("font-extrabold text-ink-900", page ? "text-[26px]/[1.2] md:text-[32px]/[1.2]" : "text-[19px]/[1.25]")}>
        {page ? trip.title : (
          <Link href={href} className="after:absolute after:inset-0 after:rounded-card focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-primary-500">
            {trip.title}
          </Link>
        )}
      </Title>
      {trip.summary && <p className={cn("text-ink-700", page ? "md:text-base" : "line-clamp-2 text-sm")}>{trip.summary}</p>}
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-medium text-ink-700">
        <span className="inline-flex items-center gap-1.5"><MapPin className="size-4 shrink-0 text-primary-700" aria-hidden />{route}</span>
        <span className="inline-flex items-center gap-1.5"><Clock className="size-4 shrink-0 text-primary-700" aria-hidden />{duration}</span>
      </p>
      {(trip.rating != null || trend) && (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          {trip.rating != null && (
            <span className="inline-flex items-center gap-1" aria-label={t("ratingAria", { rating: trip.rating })}>
              <Star className="size-4 fill-brand-500 text-brand-500" aria-hidden />
              <span className="text-[15px] font-extrabold text-ink-900">{trip.rating.toFixed(1)}</span>
              {trip.reviews_count != null && <span className="text-ink-500">({t("reviews", { count: trip.reviews_count })})</span>}
            </span>
          )}
          {trend && <span className="inline-flex items-center gap-1 font-semibold text-success"><TrendingUp className="size-4" aria-hidden />{t("bookedThisMonth", { count: trend })}</span>}
        </p>
      )}
      {chips.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label={t("featuresLabel")}>
          {chips.slice(0, 4).map(({ Icon, label }) => (
            <li key={label} className="inline-flex items-center gap-1.5 rounded-lg bg-ink-100 px-2.5 py-1 text-[13px] font-medium text-ink-900">
              <Icon className="size-3.5 shrink-0 text-primary-700" aria-hidden />{label}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-auto border-t border-ink-100 pt-3">
        <p className="flex flex-wrap items-baseline gap-x-1.5">
          <span className="text-[13px] font-medium text-ink-500 first-letter:uppercase">{t("from")}</span>
          <Price amount={trip.price_from} className={cn("font-extrabold leading-none text-cta-600", page ? "text-[34px]" : "text-[28px]")} />
          <span className="text-[13px] font-medium text-ink-700">{trip.pricing_mode === "per_unit" ? t("perUnit", { unit: trip.unit_label ?? "unit" }) : t("perPerson")}</span>
        </p>
      </div>
      <div className="relative z-10 grid grid-cols-2 gap-2.5">
        {page ? (
          // Plain anchors on the page: a native hash change lets BookingWidget open its sheet below lg.
          <>
            <a href="#overview" className={buttonClasses("outline", "md", "h-[50px] px-2")}>{t("viewDetails")}</a>
            <a href="#book" className={buttonClasses("primary", "md", "h-[50px] gap-1.5 px-2")}>
              <CalendarDays className="size-[18px] shrink-0" aria-hidden />
              {t("bookNow")}
            </a>
          </>
        ) : (
          <>
            <Link href={href} className={buttonClasses("outline", "md", "h-[46px] px-2")}>{t("viewDetails")}</Link>
            <Link href={`${href}#book`} className={buttonClasses("primary", "md", "h-[46px] gap-1.5 px-2")} aria-label={t("bookNowAria", { title: trip.title })}>
              <CalendarDays className="size-[18px] shrink-0" aria-hidden />
              {t("bookNow")}
            </Link>
          </>
        )}
      </div>
    </>
  );
}

/** Nile cruise listing card (Penpot "NileCard", page "Nile & hotel cards + detail — v3"). */
export function NileCard({ trip, className, priority = false }: { trip: TripSummary; className?: string; priority?: boolean }) {
  return (
    <article className={cn("relative flex flex-col overflow-hidden rounded-card border border-ink-100 bg-white shadow-card transition-shadow hover:shadow-raised", className)}>
      <PhotoSlider photos={trip.photos?.length ? trip.photos : [trip.image]} priority={priority} sizes="(min-width: 1280px) 384px, (min-width: 640px) 50vw, 100vw" className="aspect-[100/62] shrink-0">
        <NileOverlays trip={trip} />
      </PhotoSlider>
      <div className="flex flex-1 flex-col gap-2.5 p-4">
        <NileInfo trip={trip} />
      </div>
    </article>
  );
}

/**
 * Top of the Nile trip page (Penpot "Nile trip detail — top summary"): gallery with thumbnails beside a summary
 * panel from lg up; stacked below. "View details" scrolls to the overview, "Book now" to the booking widget.
 */
export function NileDetailSummary({ trip, crumbs }: { trip: TripSummary; crumbs: { label: string; href?: string }[] }) {
  const tc = useTranslations("common");
  return (
    <section className="pt-0 md:pt-6">
      <div className="container-page max-md:hidden">
        <Breadcrumbs className="text-[13px] text-ink-700" label={tc("breadcrumbs")} items={crumbs} />
      </div>
      <div className="grid gap-4 md:container-page md:mt-5 md:gap-5 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-start lg:gap-8 xl:grid-cols-[minmax(0,1fr)_452px]">
        <SummaryGallery photos={trip.photos?.length ? trip.photos : [trip.image]}>
          <NileOverlays trip={trip} large />
        </SummaryGallery>
        <div className="flex flex-col gap-3 px-4 md:px-0 lg:rounded-card lg:border lg:border-ink-100 lg:bg-white lg:p-6 lg:shadow-raised">
          <Breadcrumbs className="text-[13px] text-ink-700 md:hidden" label={tc("breadcrumbs")} items={crumbs.slice(1)} />
          <NileInfo trip={trip} page />
        </div>
      </div>
    </section>
  );
}
