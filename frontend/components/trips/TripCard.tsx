import { FavouriteButton } from "@/components/account/FavouriteButton";
import { AppImage } from "@/components/ui/AppImage";
import { Badge, BadgeIcons } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import type { TripFeature, TripSummary } from "@/lib/api/types";
import { Price } from "@/lib/currency";
import { cn } from "@/lib/utils";
import { BedDouble, Bus, CalendarDays, Camera, Clock, Crown, Fish, Flame, Landmark, MapPin, Mountain, Ship, Star, UserCheck, Users, UtensilsCrossed, Waves, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { productHref } from "./paths";

const featureIcons: Record<TripFeature, LucideIcon> = {
  hotel_pickup: Bus,
  snorkeling: Fish,
  diving: Waves,
  boat_trip: Ship,
  museum_visit: Landmark,
  hotel_stay: BedDouble,
  expert_guide: UserCheck,
  meals_included: UtensilsCrossed,
  photo_stops: Camera,
  desert_safari: Mountain,
};

/** Trip card v2 (Penpot "Trip cards — v2"). Also used for packages (route chips + Transfers included). */
export function TripCard({ trip, className, priority = false }: { trip: TripSummary; className?: string; priority?: boolean }) {
  const t = useTranslations("card");
  const href = productHref(trip);
  const multiDay = (trip.days ?? 0) > 1;
  const duration = multiDay
    ? trip.nights
      ? t("daysNights", { days: trip.days!, nights: trip.nights })
      : t("days", { days: trip.days! })
    : t("hours", { hours: trip.duration_hours ?? 0 });
  const location = trip.route?.length ? trip.route.map((r) => r.name).join(", ") : trip.destination.name;

  // Top-left: service badge on the photo. Figma Nile cards (98:14208) carry the navy "Nile" tag.
  const topBadge = trip.type === "nile" ? (
    <Badge tone="navy" icon={<Waves aria-hidden />}>{t("nile")}</Badge>
  ) : trip.badges.includes("transfers_included") ? (
    <Badge tone="neutral" icon={BadgeIcons.transfers}>{t("transfersIncluded")}</Badge>
  ) : trip.free_cancellation ? (
    <Badge tone="neutral" className="[&_svg]:text-success" icon={BadgeIcons.freeCancellation}>{t("freeCancellation")}</Badge>
  ) : trip.badges.includes("deposit_only") ? (
    <Badge tone="neutral" icon={BadgeIcons.deposit}>{t("depositOnly")}</Badge>
  ) : null;
  // Bottom-left: highlight ribbon set in the admin "Trip card" section.
  const highlight = trip.card_badge ?? (trip.badges.includes("best_seller") ? "best_seller" : null);
  const HighlightIcon = highlight === "popular" ? Flame : Crown;

  const tourType = trip.type === "nile"
    ? { label: t("nileCruise"), Icon: Ship, tone: "bg-primary-100" }
    : multiDay
      ? { label: t("multiDayTour"), Icon: BedDouble, tone: "bg-brand-100" }
      : trip.booking_types.length > 1
        ? { label: t("privateGroup"), Icon: Users, tone: "bg-ink-100" }
        : trip.booking_types[0] === "private"
          ? { label: t("privateTour"), Icon: Users, tone: "bg-ink-100" }
          : trip.booking_types[0] === "group"
            ? { label: t("groupTour"), Icon: Users, tone: "bg-ink-100" }
            : null;
  const features = (trip.card_features ?? []).slice(0, 2);

  return (
    <article className={cn("group relative flex flex-col rounded-card border border-ink-100 bg-white p-2 shadow-card transition-shadow hover:shadow-raised", className)}>
      <div className="relative aspect-[16/10] overflow-hidden rounded-image bg-ink-100">
        <AppImage
          src={trip.image.url}
          alt={trip.image.alt}
          fill
          sizes="(min-width: 1280px) 384px, (min-width: 640px) 50vw, 100vw"
          className="object-cover transition-transform duration-500 group-hover:scale-105"
          preload={priority}
        />
        {topBadge && <div className="absolute start-3 top-3 rounded-pill bg-white shadow-sm">{topBadge}</div>}
        {highlight && (
          <span className="absolute bottom-3 start-3 inline-flex h-7 items-center gap-1.5 rounded-pill bg-gold-500 px-3 text-xs font-bold uppercase tracking-wide text-white shadow-sm">
            <HighlightIcon className="size-4" aria-hidden />
            {t(highlight === "popular" ? "popular" : "bestSeller")}
          </span>
        )}
        <FavouriteButton kind="trip" item={trip} />
      </div>

      <div className="flex flex-1 flex-col gap-2 px-2 pb-2 pt-3 sm:px-1.5">
        <h3 className="text-[17px] font-semibold leading-snug text-ink-900">
          <Link href={href} className="after:absolute after:inset-0 after:rounded-card focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-primary-500">
            {trip.title}
          </Link>
        </h3>
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-700">
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-4 shrink-0" aria-hidden />
            {location}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="size-4 shrink-0" aria-hidden />
            {duration}
          </span>
        </p>
        {trip.route && trip.route.length > 0 && (
          <ol className="flex flex-wrap items-center gap-1 text-xs font-medium text-primary-700" aria-label={t("route")}>
            {trip.route.map((r, i) => (
              <li key={r.name} className="flex items-center gap-1">
                <span className="rounded-pill bg-primary-100 px-2 py-0.5">{t("stageChip", { name: r.name, days: r.days })}</span>
                {i < trip.route!.length - 1 && <span aria-hidden className="h-0.5 w-3 bg-primary-700" />}
              </li>
            ))}
          </ol>
        )}
        {trip.rating != null && (
          <p className="flex items-center gap-1 text-sm text-ink-700" aria-label={t("ratingAria", { rating: trip.rating })}>
            <Star className="size-4 fill-gold-500 text-gold-500" aria-hidden />
            <span className="font-bold text-ink-900">{trip.rating.toFixed(1)}</span>
            {trip.reviews_count != null && <span>({t("reviews", { count: trip.reviews_count })})</span>}
          </p>
        )}
        {tourType && (
          <p className={cn("inline-flex w-fit items-center gap-1.5 rounded-pill px-3 py-1 text-sm font-semibold text-ink-900", tourType.tone)}>
            <tourType.Icon className="size-4" aria-hidden />
            {tourType.label}
          </p>
        )}
        {features.length > 0 && (
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-700" aria-label={t("featuresLabel")}>
            {features.map((key) => {
              const Icon = featureIcons[key];
              return (
                <li key={key} className="inline-flex items-center gap-1.5">
                  {Icon && <Icon className="size-4 shrink-0" aria-hidden />}
                  {t(`features.${key}`)}
                </li>
              );
            })}
          </ul>
        )}

        <div className="mt-auto pt-3">
          <p className="text-xs text-ink-500 first-letter:uppercase">{t("from")}</p>
          <p className="flex items-baseline gap-1.5">
            <Price amount={trip.price_from} className="text-2xl font-bold leading-8 text-gold-500" />
            <span className="text-sm text-ink-700">{trip.pricing_mode === "per_unit" ? t("perUnit", { unit: trip.unit_label ?? "unit" }) : t("perPerson")}</span>
          </p>
        </div>
        <div className="relative z-10 grid grid-cols-2 gap-2 pt-1">
          <Link href={href} className={buttonClasses("outline", "sm", "h-10 border-ink-300 px-2 text-ink-900 hover:border-primary-700")}>
            {t("viewDetails")}
          </Link>
          <Link href={`${href}#book`} className={buttonClasses("primary", "sm", "h-10 gap-1.5 px-2")} aria-label={t("bookNowAria", { title: trip.title })}>
            <CalendarDays className="size-4 shrink-0" aria-hidden />
            {t("bookNow")}
          </Link>
        </div>
      </div>
    </article>
  );
}
