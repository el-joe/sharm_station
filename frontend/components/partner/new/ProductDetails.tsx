"use client";

import { AmenitiesPanel } from "@/components/accommodation/AmenitiesPanel";
import { AmenityIcon } from "@/components/accommodation/AmenityIcon";
import { PropertyStars } from "@/components/accommodation/PropertyCard";
import { SeasonPriceTable } from "@/components/booking/SeasonPriceTable";
import { MapEmbed } from "@/components/map/MapEmbed";
import { hasCoords } from "@/components/map/types";
import { GuestReviewsSection } from "@/components/reviews/GuestReviewsSection";
import { Faq } from "@/components/trips/Faq";
import { Highlights } from "@/components/trips/Highlights";
import { IncludedList } from "@/components/trips/IncludedList";
import { MeetingPoint } from "@/components/trips/MeetingPoint";
import { NileFacts } from "@/components/trips/NileFacts";
import { PackageRouteBanner } from "@/components/trips/PackageRouteBanner";
import { Policies } from "@/components/trips/Policies";
import { Timeline } from "@/components/trips/Timeline";
import { TripGallery } from "@/components/trips/TripGallery";
import { TripRoute } from "@/components/trips/TripRoute";
import { WhatToBring } from "@/components/trips/WhatToBring";
import { AppImage } from "@/components/ui/AppImage";
import { Button } from "@/components/ui/Button";
import type { Building, PartnerCatalogueItem, PartnerPrices, RoomSummary, TripDetail } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { Clock, CreditCard, MapPin, Star, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Chip, PriceBreakdown } from "../shared";
import { ConditionChips } from "./CatalogueStep";

interface Tab {
  key: string;
  label: string;
  content: ReactNode;
}

/**
 * Head of the booking form: the product with everything the client sees on the website (description, photos,
 * itinerary, route, what is included, policies, reviews), in tabs, with prices at partner price.
 */
export function ProductDetails({ image, title, stars, facts, chips, tabs, onChange }: { image: string | null; title: string; stars?: number; facts: { icon: ReactNode; text: string }[]; chips: ReactNode; tabs: Tab[]; onChange: () => void }) {
  const t = useTranslations("partnerPanel.newBooking.configure");
  const id = useId();
  const [active, setActive] = useState<string | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const current = tabs.find((x) => x.key === active);

  // Arrow keys move between tabs (ARIA tabs pattern).
  const onKeyDown = (e: KeyboardEvent) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const buttons = [...(list.current?.querySelectorAll<HTMLButtonElement>("[role=tab]") ?? [])];
    const next = buttons[(buttons.indexOf(document.activeElement as HTMLButtonElement) + step + buttons.length) % buttons.length];
    next?.focus();
  };

  return (
    <section className="flex flex-col gap-4 rounded-card border border-ink-100 bg-white p-4 shadow-card" aria-label={title} data-testid="product-details">
      <div className="flex items-start gap-4">
        <span className="relative h-[84px] w-24 shrink-0 overflow-hidden rounded-image bg-partner-100 sm:h-[104px] sm:w-[150px]">{image && <AppImage src={image} alt="" fill sizes="150px" className="object-cover" />}</span>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-base font-bold leading-snug text-ink-900 sm:text-lg">
              {title} {stars ? <PropertyStars stars={stars} className="align-[-2px]" /> : null}
            </h2>
            <Button variant="ghost" size="sm" onClick={onChange} className="-mt-1 shrink-0">
              {t("change")}
            </Button>
          </div>
          <ul className="flex flex-wrap gap-x-3.5 gap-y-1 text-[13px] text-ink-700 [&_svg]:size-3.5 [&_svg]:shrink-0 [&_svg]:text-ink-500">
            {facts.map((f) => (
              <li key={f.text} className="inline-flex items-center gap-1.5">
                {f.icon}
                {f.text}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-1.5 empty:hidden max-sm:hidden">{chips}</div>
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5 empty:hidden sm:hidden">{chips}</div>

      <div ref={list} role="tablist" aria-label={t("details")} onKeyDown={onKeyDown} className="flex flex-wrap gap-1 rounded-image bg-ink-100 p-1">
        {tabs.map((x) => {
          const on = x.key === active;
          return (
            <button
              key={x.key}
              id={`${id}-${x.key}`}
              type="button"
              role="tab"
              aria-selected={on}
              aria-controls={`${id}-panel`}
              onClick={() => setActive(on ? null : x.key)}
              className={cn("h-9 rounded-[9px] px-3 text-[13px] font-semibold transition-colors", on ? "bg-white text-partner-600 shadow-card" : "text-ink-700 hover:bg-white/70")}
            >
              {x.label}
            </button>
          );
        })}
      </div>
      {current && (
        <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-${current.key}`} className="flex min-w-0 flex-col gap-5">
          {current.content}
        </div>
      )}
    </section>
  );
}

/** Trip, Nile trip or package. */
export function TripDetails({ trip, item, prices, travelDate, partnerOf, onChange }: { trip: TripDetail; item: PartnerCatalogueItem; prices: PartnerPrices | null; travelDate: string; partnerOf: (amount: number) => number; onChange: () => void }) {
  const t = useTranslations("trip");
  const td = useTranslations("partnerPanel.newBooking.configure.tabs");
  const tc = useTranslations("card");
  const duration = trip.days && trip.days > 1 ? (trip.nights ? tc("daysNights", { days: trip.days, nights: trip.nights }) : tc("days", { days: trip.days })) : trip.duration_hours ? tc("hours", { hours: trip.duration_hours }) : null;
  const stops = trip.route_stops ?? [];
  const meeting = Boolean(trip.meeting_point.text || trip.meeting_point.lat);
  const reviews = trip.guest_reviews && trip.guest_reviews.count > 0 ? trip.guest_reviews : null;
  const rating = reviews?.average ?? trip.rating;
  const tabs: (Tab | false)[] = [
    {
      key: "overview",
      label: td("overview"),
      content: (
        <>
          {trip.description && <p className="whitespace-pre-line text-ink-700">{trip.description}</p>}
          {trip.stages && trip.stages.length > 0 && <PackageRouteBanner stages={trip.stages} />}
          {trip.gallery.length > 0 && <TripGallery images={trip.gallery} />}
          {trip.highlights.length > 0 && <Highlights items={trip.highlights} />}
          {trip.vessel && <NileFacts vessel={trip.vessel} />}
          <WhatToBring items={trip.what_to_bring} />
          {trip.faq.length > 0 && <Faq items={trip.faq} />}
        </>
      ),
    },
    trip.timeline.length > 0 && { key: "itinerary", label: td("itinerary"), content: <Timeline days={trip.timeline} /> },
    {
      key: "prices",
      label: td("prices"),
      content: (
        <>
          {prices && <PriceBreakdown prices={prices} unitLabel={trip.unit_label} />}
          {trip.price_list.length > 0 && <SeasonPriceTable seasons={trip.price_list} unit={trip.pricing_mode === "per_unit" ? "unit" : "person"} highlightDate={travelDate} partnerOf={partnerOf} />}
        </>
      ),
    },
    (stops.length > 0 || meeting) && {
      key: "route",
      label: stops.length ? t("route") : t("meetingPoint"),
      content: stops.length ? <TripRoute stops={stops} /> : <MeetingPoint text={trip.meeting_point.text} lat={trip.meeting_point.lat} lng={trip.meeting_point.lng} label={trip.meeting_point.label} />,
    },
    (trip.included.length > 0 || trip.excluded.length > 0) && { key: "included", label: t("included"), content: <IncludedList included={trip.included} excluded={trip.excluded} /> },
    { key: "policies", label: t("policies"), content: <Policies cancellation={trip.policies.cancellation} cancellationPage={trip.policies.cancellation_page} childrenPolicy={trip.policies.children} /> },
    reviews !== null && { key: "reviews", label: td("reviews"), content: <GuestReviewsSection data={reviews} /> },
  ];
  return (
    <ProductDetails
      image={item.cover_image}
      title={trip.title}
      onChange={onChange}
      facts={[
        ...(duration ? [{ icon: <Clock aria-hidden />, text: duration }] : []),
        { icon: <MapPin aria-hidden />, text: trip.route?.length ? trip.route.map((r) => r.name).join(" → ") : trip.destination.name },
        ...(trip.max_persons ? [{ icon: <Users aria-hidden />, text: td("maxPersons", { count: trip.max_persons }) }] : []),
        ...(rating != null ? [{ icon: <Star aria-hidden />, text: t("rating", { rating, count: reviews?.count ?? trip.reviews_count ?? 0 }) }] : []),
        { icon: <CreditCard aria-hidden />, text: td("deposit", { percent: trip.deposit_percent }) },
      ]}
      chips={
        <>
          {item.features.map((f) => (
            <Chip key={f.code} tone="feature" icon={<AmenityIcon icon={f.icon} />}>
              {f.label}
            </Chip>
          ))}
          <ConditionChips item={item} />
        </>
      }
      tabs={tabs.filter((x): x is Tab => Boolean(x))}
    />
  );
}

/** Property of an accommodation booking. */
export function StayDetails({ building: b, rooms, item, prices, onChange }: { building: Building; rooms: RoomSummary[]; item: PartnerCatalogueItem; prices: { name: string; prices: PartnerPrices } | null; onChange: () => void }) {
  const t = useTranslations("buildingPage");
  const tt = useTranslations("trip");
  const td = useTranslations("partnerPanel.newBooking.configure.tabs");
  const tm = useTranslations("map");
  const tl = useTranslations("partnerPanel.newBooking.catalogue");
  const gallery = [b.image, ...(b.gallery ?? []), ...rooms.map((r) => ({ url: r.image.url, alt: r.name }))].filter((img, i, all) => all.findIndex((x) => x.url === img.url) === i);
  const reviews = b.guest_reviews && b.guest_reviews.count > 0 ? b.guest_reviews : null;
  const rating = reviews?.average ?? b.google?.rating ?? null;
  const tabs: (Tab | false)[] = [
    {
      key: "overview",
      label: td("overview"),
      content: (
        <>
          {b.description && <p className="whitespace-pre-line text-ink-700">{b.description}</p>}
          <TripGallery images={gallery} />
        </>
      ),
    },
    b.amenity_items.length > 0 && { key: "amenities", label: t("nav.amenities"), content: <AmenitiesPanel items={b.amenity_items} gridClassName="grid-cols-2 sm:grid-cols-3" className="p-0 shadow-none border-0 md:p-0" /> },
    prices !== null && {
      key: "prices",
      label: td("prices"),
      content: (
        <>
          <p className="text-sm text-ink-700">{td("roomPrices", { room: prices.name })}</p>
          <PriceBreakdown prices={prices.prices} />
        </>
      ),
    },
    hasCoords(b.lat, b.lng) && {
      key: "location",
      label: tm("location"),
      content: (
        <MapEmbed lat={b.lat} lng={b.lng} name={b.name} className="border-0 shadow-none" mapClassName="rounded-image">
          <p className="flex items-start gap-2 font-semibold text-ink-900">
            <MapPin className="mt-0.5 size-5 shrink-0 text-cta-600" aria-hidden />
            {b.address || b.location}
          </p>
        </MapEmbed>
      ),
    },
    {
      key: "policies",
      label: tt("policies"),
      content: (
        <div className="flex flex-col gap-3 text-ink-700">
          <p>{t("rules.times", { in: b.check_in_from, out: b.check_out_until })}</p>
          {b.cancellation_policy && (
            <p className="whitespace-pre-line">
              <span className="font-semibold text-ink-900">{t("essentials.cancellation")}:</span> {b.cancellation_policy}
            </p>
          )}
          <p>{t("rules.deposit", { percent: b.deposit_percent })}</p>
          <p>{b.taxes_included ? t("rules.taxesIncluded") : t("rules.taxesExtra")}</p>
          <p>{t("rules.rooms")}</p>
        </div>
      ),
    },
    reviews !== null && { key: "reviews", label: td("reviews"), content: <GuestReviewsSection data={reviews} /> },
  ];
  return (
    <ProductDetails
      image={b.image.url}
      title={b.name}
      stars={b.stars}
      onChange={onChange}
      facts={[
        ...(b.location ? [{ icon: <MapPin aria-hidden />, text: b.location }] : []),
        { icon: <Clock aria-hidden />, text: t("rules.times", { in: b.check_in_from, out: b.check_out_until }) },
        ...(rating != null ? [{ icon: <Star aria-hidden />, text: tt("rating", { rating, count: reviews?.count ?? b.google?.total ?? 0 }) }] : []),
        { icon: <CreditCard aria-hidden />, text: td("deposit", { percent: b.deposit_percent }) },
      ]}
      chips={
        <>
          <ConditionChips item={item} />
          <Chip>{b.taxes_included ? tl("taxesIncluded") : tl("taxesExtra")}</Chip>
        </>
      }
      tabs={tabs.filter((x): x is Tab => Boolean(x))}
    />
  );
}
