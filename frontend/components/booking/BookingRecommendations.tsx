"use client";

import { productHref } from "@/components/trips/paths";
import { AppImage } from "@/components/ui/AppImage";
import { buttonClasses } from "@/components/ui/Button";
import { Stars } from "@/components/ui/Stars";
import { Link } from "@/i18n/navigation";
import { api } from "@/lib/api/client";
import type { BookingRecommendation, Locale, PropertySummary, TripSummary } from "@/lib/api/types";
import { Price } from "@/lib/currency";
import { cn, parseISODate } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BedDouble, CalendarDays, Clock, Compass, MapPin, PlaneLanding, Repeat, Sparkles, Star, Users } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";

type Stays = Extract<BookingRecommendation, { kind: "stays" }>;
type Trips = Extract<BookingRecommendation, { kind: "trips" }>;
type Transfer = Extract<BookingRecommendation, { kind: "transfer" }>;

/**
 * "Complete your trip" (Penpot "Post-booking recommendations — v1"): a prefilled airport transfer, hotels and trips
 * around the booking, ranked by the API. Every link opens the product with the booking's dates and party filled in.
 */
export function BookingRecommendations({ reference, accessToken, auth, className }: { reference: string; accessToken: string | null; auth: boolean; className?: string }) {
  const t = useTranslations("recommendations");
  const locale = useLocale() as Locale;
  const { data: sections = [] } = useQuery({
    queryKey: ["booking-recommendations", reference, locale, accessToken, auth],
    queryFn: () => api.bookingRecommendations(reference, { locale, accessToken, auth }).catch(() => []),
    staleTime: 5 * 60_000,
  });
  if (!sections.length) return null;
  const city = sections[0].destination.name;

  return (
    <section id="recommendations" aria-labelledby="recommendations-title" className={cn("@container flex scroll-mt-36 flex-col gap-6 rounded-panel bg-sand-50 p-4 md:gap-7 md:p-6 lg:p-8", className)} data-testid="booking-recommendations">
      <header className="flex flex-col items-start gap-2.5">
        <span className="inline-flex items-center gap-1.5 rounded-pill bg-brand-100 px-3 py-1.5 text-[13px] font-semibold text-brand-700">
          <Sparkles className="size-3.5 text-cta-600" aria-hidden /> {t("eyebrow")}
        </span>
        <h2 id="recommendations-title" className="font-display text-2xl font-semibold leading-tight text-ink-900 md:text-[28px] lg:text-[34px]">
          {t("title", { city })}
        </h2>
        <p className="max-w-[720px] text-sm text-ink-700 md:text-base">{t("intro")}</p>
      </header>
      {sections.map((section) =>
        section.kind === "transfer" ? (
          <TransferOffer key="transfer" section={section} />
        ) : section.kind === "stays" ? (
          <Rail key={`stays-${section.destination.slug}`} title={t("staysTitle", { city: section.destination.name })} subtitle={<StaysSubtitle section={section} />}>
            {section.items.map((p) => <StayCard key={p.id} property={p} section={section} />)}
          </Rail>
        ) : (
          <Rail
            key={`trips-${section.destination.slug}`}
            title={t("tripsTitle", { city: section.destination.name })}
            subtitle={t("tripsText")}
            link={{ href: { pathname: "/trips", query: { destination: section.destination.slug } }, label: t("allTrips") }}
          >
            {section.items.map((trip) => <TripOffer key={trip.id} trip={trip} section={section} />)}
          </Rail>
        ),
      )}
    </section>
  );
}

function StaysSubtitle({ section }: { section: Stays }) {
  const t = useTranslations("recommendations");
  const format = useFormatter();
  return t("staysText", { dates: format.dateTimeRange(parseISODate(section.prefill.check_in), parseISODate(section.prefill.check_out), { day: "numeric", month: "short" }) });
}

/** Section of cards: a 3-column grid from md, a swipeable row (next card peeking) on phones. */
function Rail({ title, subtitle, link, children }: { title: string; subtitle: ReactNode; link?: { href: { pathname: "/trips"; query: Record<string, string> }; label: string }; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 md:gap-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h3 className="font-display text-xl font-semibold leading-tight text-ink-900 md:text-2xl">{title}</h3>
          <p className="mt-1 text-sm text-ink-700">{subtitle}</p>
        </div>
        {link && (
          <Link href={link.href} className="inline-flex min-h-11 shrink-0 items-center gap-1 text-sm font-semibold text-primary-700 hover:underline">
            {link.label} <ArrowRight className="size-4" aria-hidden />
          </Link>
        )}
      </div>
      <ul className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:grid-cols-2 md:gap-4 md:overflow-visible md:px-0 md:pb-0 @4xl:grid-cols-3 @4xl:gap-6">
        {children}
      </ul>
    </div>
  );
}

function Chip({ icon, children, className }: { icon: ReactNode; children: ReactNode; className?: string }) {
  return <span className={cn("inline-flex items-center gap-1.5 rounded-pill px-3 py-1.5 text-[13px] font-medium", className)}>{icon}{children}</span>;
}

function OfferCard({ href, image, badge, badgeIcon, title, meta, chip, priceLabel, price, cta }: {
  href: Parameters<typeof Link>[0]["href"];
  image: { url: string; alt: string };
  badge: string;
  badgeIcon: ReactNode;
  title: string;
  meta: ReactNode;
  chip: string;
  priceLabel: string;
  price: number | null;
  cta: string;
}) {
  return (
    <li className="w-[78%] shrink-0 snap-start sm:w-[300px] md:w-auto">
      <Link href={href} className="group flex h-full flex-col overflow-hidden rounded-card border border-ink-100 bg-white shadow-card transition-shadow hover:shadow-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-700">
        <span className="relative block aspect-[5/3] overflow-hidden bg-ink-100">
          <AppImage src={image.url} alt={image.alt} fill sizes="(min-width: 1024px) 360px, (min-width: 768px) 50vw, 80vw" className="object-cover transition-transform duration-500 group-hover:scale-105" />
          <span className="absolute start-3 top-3 inline-flex items-center gap-1.5 rounded-pill bg-white px-2.5 py-1 text-xs font-semibold text-ink-900">
            {badgeIcon} {badge}
          </span>
        </span>
        <span className="flex flex-1 flex-col gap-2.5 p-4">
          <span className="font-display text-[19px] font-semibold leading-snug text-ink-900">{title}</span>
          <span className="flex flex-wrap items-center gap-3 text-[13px] text-ink-700">{meta}</span>
          <Chip icon={<CalendarDays className="size-3.5" aria-hidden />} className="self-start bg-primary-100 text-xs font-semibold text-primary-700">{chip}</Chip>
          <span className="mt-auto flex items-end justify-between gap-2 pt-2.5">
            {price != null ? (
              <span className="flex flex-col">
                <span className="text-xs text-ink-500">{priceLabel}</span>
                <Price amount={price} className="text-xl font-bold leading-tight text-ink-900" />
              </span>
            ) : <span />}
            <span className="inline-flex items-center gap-1 text-sm font-semibold text-cta-600 group-hover:underline">
              {cta} <ArrowRight className="size-4" aria-hidden />
            </span>
          </span>
        </span>
      </Link>
    </li>
  );
}

function StayCard({ property: p, section }: { property: PropertySummary; section: Stays }) {
  const t = useTranslations("recommendations");
  const format = useFormatter();
  const { check_in, check_out, adults, children } = section.prefill;
  const nights = Math.round((parseISODate(check_out).getTime() - parseISODate(check_in).getTime()) / 86_400_000);
  const query: Record<string, string> = { check_in, check_out, adults: String(adults) };
  if (children) query.children = String(children);
  return (
    <OfferCard
      href={{ pathname: `/buildings/${p.slug}`, query }}
      image={p.image}
      badge={p.location}
      badgeIcon={<BedDouble className="size-3.5 text-cta-600" aria-hidden />}
      title={p.name}
      meta={
        <>
          {p.stars > 0 && <Stars rating={p.stars} size={13} label={t("starsAria", { stars: p.stars })} />}
          {p.google?.rating != null && (
            <span className="inline-flex items-center gap-1"><Star className="size-3.5 fill-gold-500 text-gold-500" aria-hidden /> {p.google.rating.toFixed(1)} ({p.google.total})</span>
          )}
        </>
      }
      chip={t("stayDates", { dates: format.dateTimeRange(parseISODate(check_in), parseISODate(check_out), { day: "numeric", month: "short" }), nights })}
      priceLabel={t("fromPerNight")}
      price={p.from_price}
      cta={t("seeRooms")}
    />
  );
}

function TripOffer({ trip, section }: { trip: TripSummary; section: Trips }) {
  const t = useTranslations("recommendations");
  const tc = useTranslations("card");
  const format = useFormatter();
  const { date, adults, children } = section.prefill;
  const multiDay = (trip.days ?? 0) > 1;
  const duration = multiDay
    ? trip.nights ? tc("daysNights", { days: trip.days!, nights: trip.nights }) : tc("days", { days: trip.days! })
    : tc("hours", { hours: trip.duration_hours ?? 0 });
  const query: Record<string, string> = { date, adults: String(adults) };
  if (children) query.children = String(children);
  return (
    <OfferCard
      href={{ pathname: productHref(trip), query }}
      image={trip.image}
      badge={trip.destination.name}
      badgeIcon={<Compass className="size-3.5 text-cta-600" aria-hidden />}
      title={trip.title}
      meta={
        <>
          <span className="inline-flex items-center gap-1"><Clock className="size-3.5 text-ink-500" aria-hidden /> {duration}</span>
          {trip.rating != null && (
            <span className="inline-flex items-center gap-1"><Star className="size-3.5 fill-gold-500 text-gold-500" aria-hidden /> {trip.rating.toFixed(1)}{trip.reviews_count ? ` (${trip.reviews_count})` : ""}</span>
          )}
        </>
      }
      chip={t(multiDay ? "tripFrom" : "tripFor", { date: format.dateTime(parseISODate(date), { day: "numeric", month: "short" }), guests: adults + children })}
      priceLabel={t("from")}
      price={trip.price_from}
      cta={trip.type === "nile" ? t("seeCabins") : t("bookTrip")}
    />
  );
}

function TransferOffer({ section }: { section: Transfer }) {
  const t = useTranslations("recommendations");
  const format = useFormatter();
  const { transfer: tr, destination } = section;
  const day = (iso: string) => format.dateTime(parseISODate(iso), { day: "numeric", month: "short" });
  const query: Record<string, string> = { hub: String(tr.hub_id), date: tr.date, passengers: String(tr.passengers) };
  if (tr.to) Object.assign(query, { to: tr.to.name, to_lat: String(tr.to.lat), to_lng: String(tr.to.lng) });
  if (tr.return_date) query.return = tr.return_date;
  const chip = "bg-[#1d2258] text-white [&_svg]:text-gold-500";

  return (
    <article aria-labelledby="transfer-offer-title" className="grid overflow-hidden rounded-panel bg-brand-navy-900 text-white @4xl:grid-cols-[38%_minmax(0,1fr)]" data-testid="transfer-offer">
      <div className="relative min-h-[150px] @xl:min-h-[220px]">
        <AppImage src="/images/airport.webp" alt="" fill sizes="(min-width: 1024px) 440px, 100vw" className="object-cover" />
        <span className="absolute inset-0 bg-gradient-to-b from-transparent from-45% to-brand-navy-900/55" aria-hidden />
        <span className="absolute start-4 top-4 inline-flex items-center gap-1.5 rounded-pill bg-gold-500 px-3 py-1.5 text-xs font-bold text-brand-navy-900">
          <Sparkles className="size-3.5" aria-hidden /> {t("prefilled")}
        </span>
      </div>
      <div className="flex flex-col gap-4 p-5 md:gap-[18px] md:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.1em] text-gold-500">{t("transferEyebrow")}</p>
        <h3 id="transfer-offer-title" className="font-display text-[22px] font-semibold leading-tight md:text-[28px]">
          {tr.to ? t("transferTitle", { city: destination.name, place: tr.to.name }) : t("transferTitleOpen", { city: destination.name })}
        </h3>
        <ol className="flex flex-col gap-2 self-start rounded-[14px] bg-white/[0.08] p-4 @2xl:flex-row @2xl:items-center @2xl:gap-4">
          <li className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-full bg-gold-500 text-brand-navy-900"><PlaneLanding className="size-[18px]" aria-hidden /></span>
            <span>
              <span className="block text-[15px] font-semibold">{tr.hub_name}</span>
              <span className="block text-xs text-[#aeb3d6]">{t("arrival", { date: day(tr.date) })}</span>
            </span>
          </li>
          <li aria-hidden className="ms-4 h-3.5 w-0.5 bg-[#aeb3d6]/60 @2xl:ms-0 @2xl:h-0.5 @2xl:w-12" />
          <li className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-full bg-white text-brand-navy-900"><MapPin className="size-[18px]" aria-hidden /></span>
            <span>
              <span className="block text-[15px] font-semibold">{tr.to?.name ?? t("yourHotel")}</span>
              <span className="block text-xs text-[#aeb3d6]">{tr.return_date ? t("returnOn", { date: day(tr.return_date) }) : tr.to ? destination.name : t("pickNext")}</span>
            </span>
          </li>
        </ol>
        <div className="flex flex-wrap gap-2">
          <Chip className={chip} icon={<CalendarDays className="size-3.5" aria-hidden />}>
            {tr.return_date ? t("dateBack", { date: day(tr.date), back: day(tr.return_date) }) : day(tr.date)}
          </Chip>
          {tr.return_date && <Chip className={chip} icon={<Repeat className="size-3.5" aria-hidden />}>{t("roundTrip")}</Chip>}
          <Chip className={chip} icon={<Users className="size-3.5" aria-hidden />}>{t("passengers", { count: tr.passengers })}</Chip>
        </div>
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-4">
          <Link href={{ pathname: "/transfers", query }} className={buttonClasses("cta", "lg", "gap-2")} data-testid="transfer-offer-cta">
            {t("transferCta")} <ArrowRight className="size-[18px]" aria-hidden />
          </Link>
          <p className="text-[13px] text-[#aeb3d6] sm:max-w-[280px]">{t("transferNote")}</p>
        </div>
      </div>
    </article>
  );
}
