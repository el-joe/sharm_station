import { AmenitiesPanel } from "@/components/accommodation/AmenitiesPanel";
import { BuildingSummary } from "@/components/accommodation/BuildingSummary";
import { PropertyStars } from "@/components/accommodation/PropertyCard";
import { getNationality } from "@/lib/api/nationality-server";
import { BuildingAvailability } from "@/components/accommodation/BuildingAvailability";
import { ReviewScore } from "@/components/accommodation/ReviewScore";
import { MapEmbed } from "@/components/map/MapEmbed";
import { hasCoords } from "@/components/map/types";
import { GoogleReviewsSection } from "@/components/reviews/GoogleReviewsSection";
import { GuestReviewsSection } from "@/components/reviews/GuestReviewsSection";
import { DetailSection } from "@/components/trips/DetailSection";
import { SectionNav } from "@/components/trips/SectionNav";
import { TripGallery } from "@/components/trips/TripGallery";
import { getBuilding, getCatalogueKeys, getGoogleReviews, getRooms, notFoundOrMoved } from "@/lib/api/server";
import type { Locale, RoomSummary } from "@/lib/api/types";
import { pageMetadata } from "@/lib/seo";
import { tripImage } from "@/lib/api/images";
import { nightsBetween } from "@/lib/utils";
import { MapPin } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

export async function generateStaticParams() {
  const keys = await getCatalogueKeys();
  return keys.buildings.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/[locale]/buildings/[slug]">): Promise<Metadata> {
  const { locale, slug } = await params;
  const b = await getBuilding(slug, locale as Locale);
  if (!b) return {};
  return pageMetadata({ locale, path: `/buildings/${slug}`, title: b.name, description: b.description, image: b.image.url });
}

type Search = PageProps<"/[locale]/buildings/[slug]">["searchParams"];
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const iso = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);

export default function BuildingPage({ params, searchParams }: PageProps<"/[locale]/buildings/[slug]">) {
  return (
    <Suspense fallback={<div className="h-[440px] animate-pulse bg-ink-100 md:h-[520px]" aria-hidden />}>
      <Content params={params} searchParams={searchParams} />
    </Suspense>
  );
}

/**
 * Rooms of the building marked for the searched dates (GET /rooms?building=&check_in=&check_out=): only the dates
 * are checked, not the party size, since the party can be spread over several rooms. Without dates, or when the
 * API refuses them, the building's rooms are returned as they are.
 */
async function roomsForStay(slug: string, rooms: RoomSummary[], locale: Locale, nationality: string | undefined, checkIn?: string, checkOut?: string): Promise<RoomSummary[]> {
  if (!checkIn || !checkOut) return rooms;
  try {
    const res = await getRooms({ building: slug, check_in: checkIn, check_out: checkOut }, locale, nationality);
    const byId = new Map(res.data.map((r) => [r.id, r]));
    const marked = rooms.map((r) => {
      const found = byId.get(r.id);
      return found ? { ...r, available: found.available, unavailable_reason: found.unavailable_reason, unavailable_reasons: found.unavailable_reasons, few_left: found.few_left, free_units: found.free_units, price_per_night: found.price_per_night, stay_price: found.stay_price } : r;
    });
    return [...marked.filter((r) => r.available !== false), ...marked.filter((r) => r.available === false)];
  } catch {
    return rooms;
  }
}

async function Content({ params, searchParams }: { params: PageProps<"/[locale]/buildings/[slug]">["params"]; searchParams: Search }) {
  const { locale, slug } = await params;
  const nationality = await getNationality();
  const b = await getBuilding(slug, locale as Locale, nationality);
  if (!b) return notFoundOrMoved("buildings", slug, locale as Locale);
  const raw = await searchParams;
  let checkIn = iso(one(raw.check_in));
  let checkOut = iso(one(raw.check_out));
  if (!(checkIn && checkOut && checkOut > checkIn)) checkIn = checkOut = undefined;
  const stay = {
    check_in: checkIn,
    check_out: checkOut,
    adults: Math.min(20, Math.max(1, Number(one(raw.adults)) || 2)),
    children: Math.min(10, Math.max(0, Number(one(raw.children)) || 0)),
  };
  const nights = checkIn && checkOut ? nightsBetween(checkIn, checkOut) : undefined;
  const [t, tc, tn, tm, reviews, rooms] = await Promise.all([
    getTranslations("buildingPage"),
    getTranslations("common"),
    getTranslations("nav"),
    getTranslations("map"),
    getGoogleReviews(locale as Locale),
    roomsForStay(slug, b.rooms, locale as Locale, nationality, checkIn, checkOut),
  ]);
  const rating = b.google?.rating ?? null;
  const roomTypes = new Set(b.rooms.map((r) => r.room_type)).size;
  // The cover, the uploaded gallery, each room's cover; photos of the area only while nothing is uploaded.
  const uploaded = b.gallery ?? [];
  const area = !uploaded.length && b.destination_slug ? [0, 1, 2].map((i) => ({ url: tripImage(null, b.destination_slug!, i), alt: t("areaPhoto", { location: b.location }) })) : [];
  const gallery = [b.image, ...uploaded, ...b.rooms.map((r) => ({ url: r.image.url, alt: r.name })), ...area].filter((img, i, all) => all.findIndex((x) => x.url === img.url) === i);
  const tagline = (b.description.match(/^.*?[.!?](\s|$)/)?.[0] ?? b.description).trim();
  const cancelHours = b.rooms.find((r) => r.free_cancellation_hours != null)?.free_cancellation_hours ?? null;
  const cancellation =
    cancelHours == null ? t("essentials.cancellationPolicy") : cancelHours >= 48 && cancelHours % 24 === 0 ? t("essentials.freeDays", { count: cancelHours / 24 }) : t("essentials.freeHours", { count: cancelHours });
  const sections = [
    { id: "overview", label: t("nav.overview") },
    { id: "gallery", label: t("nav.gallery") },
    ...(b.amenity_items.length ? [{ id: "amenities", label: t("nav.amenities") }] : []),
    { id: "availability", label: t("nav.availability") },
    ...(hasCoords(b.lat, b.lng) ? [{ id: "location", label: t("nav.location") }] : []),
    { id: "reviews", label: t("nav.reviews") },
    ...(b.rooms.length ? [{ id: "book-rooms", label: t("nav.book") }] : []),
  ];
  const essentials = [
    { label: t("essentials.checkIn"), value: t("essentials.from", { time: b.check_in_from }) },
    { label: t("essentials.checkOut"), value: t("essentials.until", { time: b.check_out_until }) },
    { label: t("essentials.cancellation"), value: cancellation },
    { label: t("essentials.deposit"), value: t("essentials.depositValue", { percent: b.deposit_percent }) },
  ];

  return (
    <>
      <BuildingSummary
        building={b}
        gallery={gallery}
        rooms={rooms}
        stay={{ ...stay, nights }}
        cancelHours={cancelHours}
        crumbs={[{ label: tc("home"), href: "/" }, { label: tn("accommodation"), href: "/accommodation" }, ...(b.location ? [{ label: b.location }] : []), { label: b.name }]}
      />
      <SectionNav
        sections={sections}
        variant="chips"
        title={b.name}
        meta={
          <>
            {b.location && (
              <>
                <MapPin aria-hidden />
                <span className="truncate">{b.location}</span>
              </>
            )}
            {b.location && b.stars > 0 && <span aria-hidden>·</span>}
            <PropertyStars stars={b.stars} />
          </>
        }
      />
      <div className="container-page flex flex-col gap-14 py-10 pb-28 lg:gap-16 lg:py-12">
        <section id="overview" aria-label={t("nav.overview")} className="flex scroll-mt-40 flex-col gap-4 border-b border-ink-100 pb-8 md:flex-row md:items-center md:justify-between">
          <p className="text-ink-700 lg:text-lg">
            {b.stars > 0 && <PropertyStars stars={b.stars} className="me-2 align-[-2px]" />}
            {b.location && <span className="font-medium text-ink-900">{b.location} · </span>}
            {tagline}
          </p>
          {rating != null && <ReviewScore rating={rating} total={b.google?.total ?? 0} className="shrink-0 self-end md:self-auto" />}
        </section>

        <DetailSection
          id="gallery"
          eyebrow={t("eyebrows.gallery")}
          title={t("gallery")}
          aside={<span className="text-eyebrow rounded-pill border border-ink-300 px-3 py-1.5 text-ink-700">{t("photos", { count: gallery.length })}</span>}
        >
          <TripGallery images={gallery} />
        </DetailSection>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-10">
          <section aria-labelledby="story-title">
            <p className="text-eyebrow mb-3 text-brand-700">{t("eyebrows.building")}</p>
            <h2 id="story-title" className="text-h3 text-ink-900">{b.location ? t("storyTitle", { location: b.location }) : b.name}</h2>
            <div className="mt-4 flex flex-col gap-4 text-ink-700 lg:text-lg">
              {b.description.split(/\n{2,}/).map((para, i) => <p key={i}>{para}</p>)}
              <p>{t("storyRooms", { count: roomTypes })}</p>
            </div>
          </section>
          <aside aria-labelledby="essentials-title" className="self-start rounded-card border border-ink-100 bg-white p-6 shadow-card">
            <h2 id="essentials-title" className="text-[22px] font-semibold text-ink-900">{t("essentials.title")}</h2>
            <dl className="mt-4 divide-y divide-ink-100 text-sm">
              {essentials.map((e) => (
                <div key={e.label} className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-ink-700">{e.label}</dt>
                  <dd className="text-end font-medium text-ink-900">{e.value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-sm text-ink-700">{t("essentials.children")}</p>
          </aside>
        </div>

        {b.amenity_items.length > 0 && <AmenitiesPanel id="amenities" items={b.amenity_items} />}

        <BuildingAvailability
          building={{ slug: b.slug, name: b.name, location: b.location, image: b.image.url, deposit_percent: b.deposit_percent, taxes_included: b.taxes_included, tax_per_night: b.tax_per_night }}
          rooms={rooms}
          stay={stay}
          nights={nights}
        />

        <div className="grid gap-6 lg:grid-cols-2">
          {hasCoords(b.lat, b.lng) && (
            <section id="location" aria-labelledby="location-title" className="scroll-mt-40 rounded-card border border-ink-100 bg-white p-5 shadow-card md:p-6">
              <h2 id="location-title" className="text-h3 mb-4 text-ink-900">{tm("location")}</h2>
              <MapEmbed lat={b.lat} lng={b.lng} name={b.name} className="border-0 shadow-none" mapClassName="rounded-image">
                <p className="flex items-start gap-2 font-semibold text-ink-900"><MapPin className="mt-0.5 size-5 shrink-0 text-cta-600" aria-hidden />{b.address || b.location}</p>
              </MapEmbed>
            </section>
          )}
          <section aria-labelledby="rules-title" className="self-start rounded-card border border-ink-100 bg-white p-5 shadow-card md:p-6">
            <h2 id="rules-title" className="text-h3 mb-4 text-ink-900">{t("rules.title")}</h2>
            <div className="flex flex-col gap-3 text-ink-700">
              <p>{t("rules.times", { in: b.check_in_from, out: b.check_out_until })}</p>
              {b.cancellation_policy && <p><span className="font-semibold text-ink-900">{t("essentials.cancellation")}:</span> {b.cancellation_policy}</p>}
              <p>{t("rules.deposit", { percent: b.deposit_percent })}</p>
              <p>{b.taxes_included ? t("rules.taxesIncluded") : t("rules.taxesExtra")}</p>
              <p>{t("rules.rooms")}</p>
            </div>
          </section>
        </div>

        {b.guest_reviews && b.guest_reviews.count > 0 ? <GuestReviewsSection data={b.guest_reviews} /> : <GoogleReviewsSection data={reviews} compact limit={2} className="scroll-mt-40" />}
      </div>
    </>
  );
}
