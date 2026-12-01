"use client";

import { AppImage } from "@/components/ui/AppImage";
import { productHref } from "@/components/trips/paths";
import { Link, usePathname } from "@/i18n/navigation";
import type { DestinationSummary, PropertySummary, TripSummary } from "@/lib/api/types";
import { Price } from "@/lib/currency";
import { cn } from "@/lib/utils";
import { ArrowRight, ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { NAV_ITEMS } from "./nav";

export interface MegaNavData {
  destinations: DestinationSummary[];
  featuredTrip: TripSummary | null;
  properties: PropertySummary[];
}

type MenuKey = "trips" | "accommodation";

const TRIP_TYPES = [
  { key: "dayTrips", href: "/trips?type=single_day" },
  { key: "multiDay", href: "/trips?type=multi_day" },
  { key: "nile", href: "/nile" },
  { key: "packages", href: "/packages" },
] as const;

/**
 * Desktop main navigation (Figma Global/Header, 54:14476) with the Trips and Accommodation
 * mega-menus (54:14889, 54:15280). Each item with a menu is a link plus a disclosure button,
 * so the link still navigates; the panel opens on hover, on the chevron button and closes on Esc.
 */
export function MegaNav({ data }: { data?: MegaNavData }) {
  const t = useTranslations();
  const pathname = usePathname();
  const [open, setOpen] = useState<MenuKey | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Close on navigation (render-time reset instead of an effect).
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(null);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    const onDown = (e: PointerEvent) => !navRef.current?.contains(e.target as Node) && setOpen(null);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  const hasMenu = (key: string): key is MenuKey => !!data && (key === "trips" || key === "accommodation");
  const enter = (key: MenuKey) => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setOpen(key);
  };
  const leave = () => {
    closeTimer.current = setTimeout(() => setOpen(null), 150);
  };

  return (
    <nav ref={navRef} aria-label={t("header.mainNav")} className="hidden lg:block" onMouseLeave={leave}>
      <ul className="flex items-center gap-5 xl:gap-[26px]">
        {NAV_ITEMS.map((item) => {
          const menu = hasMenu(item.key) ? item.key : null;
          const active = open === item.key;
          const current = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <li key={item.key} className="flex items-center" onMouseEnter={menu ? () => enter(menu) : () => setOpen(null)}>
              <Link
                href={item.href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "border-b-2 py-1.5 text-base font-semibold text-ink-900 transition-colors hover:text-primary-700",
                  active || current ? "border-primary-700" : "border-transparent",
                )}
              >
                {t(`nav.${item.key}`)}
              </Link>
              {menu && (
                <button
                  type="button"
                  aria-expanded={active}
                  aria-controls={`mega-${menu}`}
                  aria-label={t("header.showMenu", { name: t(`nav.${item.key}`) })}
                  onClick={() => setOpen(active ? null : menu)}
                  className="ms-0.5 grid size-6 place-items-center rounded-full text-ink-700 hover:bg-ink-100"
                >
                  <ChevronDown className={cn("size-4 transition-transform", active && "rotate-180")} aria-hidden />
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {data && open && (
        <div
          id={`mega-${open}`}
          onMouseEnter={() => enter(open)}
          className="absolute inset-x-0 top-full border-b border-ink-100 bg-white shadow-raised animate-fade-in"
        >
          <div className="container-page grid grid-cols-[280px_280px_1fr] gap-6 pt-8 pb-10">
            <MenuColumn title={t("megaMenu.destinations")}>
              {data.destinations.slice(0, 6).map((d) => (
                <li key={d.slug}>
                  <Link href={open === "trips" ? `/trips?destination=${d.slug}` : `/accommodation?destination=${d.slug}`} className="text-base text-ink-900 hover:text-primary-700 hover:underline">
                    {d.name}
                  </Link>
                </li>
              ))}
            </MenuColumn>
            {open === "trips" ? (
              <>
                <div>
                  <MenuColumn title={t("megaMenu.tripTypes")}>
                    {TRIP_TYPES.map((x) => (
                      <li key={x.key}>
                        <Link href={x.href} className="text-base text-ink-900 hover:text-primary-700 hover:underline">
                          {t(`megaMenu.types.${x.key}`)}
                        </Link>
                      </li>
                    ))}
                  </MenuColumn>
                  <ViewAll href="/trips" label={t("megaMenu.allTrips")} />
                </div>
                {data.featuredTrip && <FeaturedTrip trip={data.featuredTrip} />}
              </>
            ) : (
              <div className="col-span-2">
                <p className="text-eyebrow mb-5 text-ink-500">{t("megaMenu.buildings")}</p>
                <ul className="grid max-w-[760px] grid-cols-2 gap-6">
                  {data.properties.slice(0, 2).map((p) => (
                    <li key={p.slug}>
                      <Link href={`/accommodation/${p.slug}`} className="group block">
                        <span className="relative block aspect-[368/180] overflow-hidden rounded-image bg-ink-100">
                          <AppImage src={p.image.url} alt={p.image.alt} fill sizes="368px" className="object-cover transition-transform duration-500 group-hover:scale-105" />
                        </span>
                        <span className="mt-3 block text-base font-semibold text-ink-900 group-hover:underline">{p.name}</span>
                        <span className="mt-1 block text-sm text-ink-500">
                          {p.location}
                          {p.stars > 0 && <> · {t("megaMenu.stars", { count: p.stars })}</>}
                          {p.from_price != null && (
                            <>
                              {" "}
                              · {t("card.from")} <Price amount={p.from_price} /> {t("megaMenu.perNight")}
                            </>
                          )}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <ViewAll href="/accommodation" label={t("megaMenu.allAccommodation")} />
              </div>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}

function MenuColumn({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-eyebrow mb-5 text-ink-500">{title}</p>
      <ul className="flex flex-col gap-5">{children}</ul>
    </div>
  );
}

function ViewAll({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="group mt-7 inline-flex items-center gap-2 text-base font-semibold text-primary-700 hover:underline">
      {label}
      <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" aria-hidden />
    </Link>
  );
}

function FeaturedTrip({ trip }: { trip: TripSummary }) {
  const t = useTranslations();
  const duration =
    trip.days && trip.days > 1
      ? t("card.days", { days: trip.days })
      : t("card.hours", { hours: trip.duration_hours ?? 0 });
  return (
    <div>
      <p className="text-eyebrow mb-5 text-ink-500">{t("megaMenu.featuredTrip")}</p>
      <Link href={productHref(trip)} className="group block max-w-[560px]">
        <span className="relative block aspect-[560/220] overflow-hidden rounded-image bg-ink-100">
          <AppImage src={trip.image.url} alt={trip.image.alt} fill sizes="560px" className="object-cover transition-transform duration-500 group-hover:scale-105" />
        </span>
        <span className="mt-3 block text-base font-semibold text-ink-900 group-hover:underline">{trip.title}</span>
        <span className="mt-1 block text-sm text-ink-500">
          {trip.destination.name} · {duration} · {t("card.from")} <Price amount={trip.price_from} />
        </span>
      </Link>
    </div>
  );
}
