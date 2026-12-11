import { AmenitiesPanel } from "@/components/accommodation/AmenitiesPanel";
import { DetailHero } from "@/components/accommodation/BuildingHero";
import { PropertyStars } from "@/components/accommodation/PropertyCard";
import { getNationality } from "@/lib/api/nationality-server";
import { RoomActions } from "@/components/accommodation/RoomActions";
import { RoomBookingWidget } from "@/components/accommodation/RoomBookingWidget";
import { RoomCard } from "@/components/accommodation/RoomCard";
import { MapEmbed } from "@/components/map/MapEmbed";
import { hasCoords } from "@/components/map/types";
import { GoogleReviewsSection } from "@/components/reviews/GoogleReviewsSection";
import { SeasonPriceTable } from "@/components/booking/SeasonPriceTable";
import { DetailSection } from "@/components/trips/DetailSection";
import { SectionNav } from "@/components/trips/SectionNav";
import { TripGallery } from "@/components/trips/TripGallery";
import { Link } from "@/i18n/navigation";
import { getCatalogueKeys, getGoogleReviews, getRoom } from "@/lib/api/server";
import type { Locale } from "@/lib/api/types";
import { Price } from "@/lib/currency";
import { pageMetadata } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import { ArrowRight, Clock, MapPin } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";

export async function generateStaticParams() {
  const keys = await getCatalogueKeys();
  return keys.rooms.map((id) => ({ id: String(id) }));
}

export async function generateMetadata({ params }: PageProps<"/[locale]/rooms/[id]">): Promise<Metadata> {
  const { locale, id } = await params;
  const room = await getRoom(Number(id), locale as Locale);
  if (!room) return {};
  return pageMetadata({ locale, path: `/rooms/${id}`, title: `${room.name} · ${room.building.name}`, description: room.description, image: room.image.url });
}

export default function RoomPage({ params }: PageProps<"/[locale]/rooms/[id]">) {
  return (
    <Suspense fallback={<div className="h-[440px] animate-pulse bg-ink-100 md:h-[520px]" aria-hidden />}>
      <RoomContent params={params} />
    </Suspense>
  );
}

/**
 * Room page (Figma "Room detail", 121:325874 / 121:325791): hero, section tabs, overview with Save / Share, the
 * room story, gallery, amenities, seasonal prices, the building, good to know, reviews and other rooms, with the
 * booking widget alongside.
 */
async function RoomContent({ params }: { params: PageProps<"/[locale]/rooms/[id]">["params"] }) {
  const { locale, id } = await params;
  const room = Number.isInteger(Number(id)) ? await getRoom(Number(id), locale as Locale, await getNationality()) : null;
  if (!room) notFound();
  const [t, tc, tn, tb, reviews] = await Promise.all([
    getTranslations("roomPage"),
    getTranslations("common"),
    getTranslations("nav"),
    getTranslations("building"),
    getGoogleReviews(locale as Locale),
  ]);
  const b = room.building_detail;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "HotelRoom",
    name: room.name,
    description: room.description,
    image: room.gallery.map((g) => (g.url.startsWith("http") ? g.url : `${SITE_URL}${g.url}`)),
    bed: room.bed_label,
    occupancy: { "@type": "QuantitativeValue", maxValue: room.max_total },
    containedInPlace: { "@type": "Hotel", name: room.building.name, address: b.address, starRating: { "@type": "Rating", ratingValue: room.building.stars } },
  };

  const intro = (room.description.match(/^.*?[.!?](\s|$)/)?.[0] ?? room.description).trim();
  const capacity = t("capacity", { adults: room.max_adults, children: room.max_children });
  const facts = [capacity, room.bed_label, room.size_m2 ? `${room.size_m2} m²` : null, room.view].filter((f): f is string => Boolean(f));
  const sections = [
    { id: "overview", label: t("nav.overview") },
    { id: "gallery", label: t("nav.gallery") },
    { id: "building", label: t("nav.building") },
    { id: "reviews", label: t("nav.reviews") },
    ...(room.other_rooms.length ? [{ id: "other", label: t("nav.other") }] : []),
    { id: "book", label: t("nav.book") },
  ];
  const chip = "inline-flex h-7 items-center gap-1 rounded-pill bg-primary-100 px-3 text-xs font-medium text-primary-700";

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <DetailHero
        image={room.image}
        crumbs={[
          { label: tc("home"), href: "/" },
          { label: tn("accommodation"), href: "/accommodation" },
          ...(room.building.location ? [{ label: room.building.location }] : []),
          { label: room.building.name, href: `/buildings/${room.building.slug}` },
        ]}
        pill={room.view || room.type_label}
        title={room.name}
        meta={[
          <>{room.building.name}{room.building.stars > 0 && <PropertyStars stars={room.building.stars} className="[&_svg]:fill-white [&_svg]:text-white" />}</>,
          room.building.location || null,
          capacity,
          <><Price amount={room.price_per_night} /> / {t("night")}</>,
        ]}
      />
      <SectionNav
        sections={sections}
        variant="chips"
        title={room.name}
        meta={
          <>
            <span className="truncate">{room.building.name}</span>
            <PropertyStars stars={room.building.stars} />
            <span aria-hidden>·</span>
            <span className="shrink-0">{capacity}</span>
          </>
        }
      />
      <div className="container-page pb-28 pt-10 lg:pb-16 lg:pt-12">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_384px] lg:gap-6">
          <div className="flex min-w-0 flex-col gap-12">
            <section id="overview" aria-label={t("nav.overview")} className="flex scroll-mt-40 flex-col gap-4">
              <p className="text-ink-700 lg:text-lg">{intro}</p>
              <div className="flex flex-wrap items-center gap-2">
                <span className={chip}>{room.building.name}{room.building.stars > 0 && <PropertyStars stars={room.building.stars} className="[&_svg]:size-3" />}</span>
                {room.view && <span className={chip}>{room.view}</span>}
                <RoomActions room={room} />
              </div>
            </section>

            <section aria-labelledby="room-title">
              <p className="text-eyebrow mb-3 text-brand-700">{t("eyebrows.room")}</p>
              <h2 id="room-title" className="text-h3 text-ink-900">{t("about")}</h2>
              <ul className="mt-4 flex flex-wrap gap-2" aria-label={t("facts")}>
                {facts.map((f) => (<li key={f} className={chip}>{f}</li>))}
              </ul>
              {room.description.trim() !== intro && <p className="mt-4 text-ink-700 lg:text-lg">{room.description}</p>}
            </section>

            <DetailSection
              id="gallery"
              eyebrow={t("eyebrows.gallery")}
              title={t("gallery")}
              aside={<span className="text-eyebrow rounded-pill border border-ink-300 px-3 py-1.5 text-ink-700">{t("photos", { count: room.gallery.length })}</span>}
            >
              <TripGallery images={room.gallery} />
            </DetailSection>

            {room.amenity_items.length > 0 && <AmenitiesPanel items={room.amenity_items} limit={6} gridClassName="grid-cols-2 sm:grid-cols-3" />}

            <SeasonPriceTable seasons={room.price_list} unit="night" priceKey="price_per_night" note={room.tax_included ? t("pricesNoteTax") : t("pricesNote")} />

            <section id="building" aria-label={t("building")} className="flex scroll-mt-40 flex-col gap-6">
              <div className="flex flex-col gap-4 rounded-card border border-ink-100 bg-white p-5 shadow-card sm:flex-row sm:items-start">
                <span className="grid size-20 shrink-0 place-items-center rounded-image bg-primary-100 text-cta-600"><MapPin className="size-6" aria-hidden /></span>
                <div className="flex min-w-0 flex-col gap-1.5">
                  <h2 className="flex flex-wrap items-center gap-2 text-xl font-semibold text-ink-900">{b.name}<PropertyStars stars={b.stars} /></h2>
                  <p className="flex items-start gap-1.5 text-sm text-ink-700"><MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />{b.address || room.building.location}</p>
                  <p className="flex items-center gap-1.5 text-sm text-ink-700"><Clock className="size-4 shrink-0" aria-hidden />{tb("times", { in: b.check_in_from, out: b.check_out_until })}</p>
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                    <Link href={`/buildings/${b.slug}`} className="inline-flex min-h-11 items-center gap-1 font-semibold text-primary-700 hover:underline">{tb("view")}<ArrowRight className="size-4 rtl:rotate-180" aria-hidden /></Link>
                    {hasCoords(b.lat, b.lng) && (
                      <a href={`https://www.google.com/maps/search/?api=1&query=${b.lat},${b.lng}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold text-primary-700 hover:underline">{tb("map")}</a>
                    )}
                  </div>
                </div>
              </div>
              {hasCoords(b.lat, b.lng) && (
                <MapEmbed lat={b.lat} lng={b.lng} name={room.building.name}>
                  <p className="flex items-start gap-2 font-semibold text-ink-900"><MapPin className="mt-0.5 size-5 shrink-0 text-cta-600" aria-hidden />{b.address}</p>
                </MapEmbed>
              )}
            </section>

            <section aria-labelledby="good-title" className="rounded-card border border-ink-100 bg-white p-6 shadow-card">
              <h2 id="good-title" className="text-h4 text-ink-900">{t("goodToKnow")}</h2>
              <div className="mt-3 flex flex-col gap-2 text-ink-700">
                {b.cancellation_policy && <p>{b.cancellation_policy}</p>}
                <p>{t("deposit", { percent: room.deposit_percent })}</p>
                {room.child_policy && <p>{room.child_policy}</p>}
              </div>
            </section>
          </div>

          <aside id="book" className="scroll-mt-40 lg:sticky lg:top-44 lg:max-h-[calc(100dvh-192px)] lg:self-start lg:overflow-y-auto lg:overscroll-contain lg:rounded-card" aria-label={t("bookingAria")}>
            <RoomBookingWidget room={room} />
          </aside>
        </div>

        <GoogleReviewsSection data={reviews} compact limit={2} className="mt-16 scroll-mt-40" />

        {room.other_rooms.length > 0 && (
          <DetailSection id="other" eyebrow={t("eyebrows.other")} title={t("otherRooms")} className="mt-16">
            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {room.other_rooms.map((r) => (<li key={r.id}><RoomCard room={r} className="h-full" /></li>))}
            </ul>
          </DetailSection>
        )}
      </div>
    </>
  );
}
