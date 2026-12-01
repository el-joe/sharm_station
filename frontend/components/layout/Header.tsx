import { Link } from "@/i18n/navigation";
import { Logo } from "@/components/ui/Logo";
import { PHONE_DISPLAY, whatsappHref } from "@/lib/site";
import { AccountMenu, FavouritesLink } from "@/components/account/AccountMenu";
import { NationalityChip } from "@/components/nationality/NationalityChip";
import { MessageCircle, Phone } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { CurrencySwitcher } from "./CurrencySwitcher";
import { LanguageSwitcher, LanguageSwitcherFallback } from "./LanguageSwitcher";
import { MobileDrawer } from "./MobileDrawer";
import { HeaderShell } from "./HeaderShell";
import { MegaNav } from "./MegaNav";
import { MobileSearch } from "./MobileSearch";
import { getHome, getMeta, getProperties, getTransferCatalog } from "@/lib/api/server";
import { getNationality } from "@/lib/api/nationality-server";
import type { Locale } from "@/lib/api/types";
import { locale as rootLocale } from "next/root-params";

export async function Header() {
  const locale = (await rootLocale()) as Locale;
  const [t, meta, home, catalog] = await Promise.all([getTranslations(), getMeta(locale), getHome(locale), getTransferCatalog(locale)]);
  const hotels = [...new Map(home.rooms.map((r) => [r.building.slug, { slug: r.building.slug, name: r.building.name, stars: r.building.stars, city: r.building.location }])).values()];
  return (
    <HeaderShell>
      <a href="#main" className="sr-only z-50 rounded-control bg-primary-700 px-4 py-2 text-white focus:not-sr-only focus:absolute focus:start-4 focus:top-2">
        {t("common.skipToContent")}
      </a>
      <div className="hidden bg-primary-700 text-white md:block md:group-data-[scrolled]/header:hidden">
        <div className="container-page flex h-9 items-center justify-between text-sm">
          <div className="flex items-center gap-6">
            <a href={`tel:${PHONE_DISPLAY.replace(/\s/g, "")}`} className="inline-flex items-center gap-2 hover:underline">
              <Phone className="size-4" aria-hidden /> {PHONE_DISPLAY}
            </a>
            <a href={whatsappHref()} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 hover:underline">
              <MessageCircle className="size-4" aria-hidden /> {t("header.whatsapp")}
            </a>
          </div>
          <div className="flex items-center gap-1.5">
            <NationalityChip />
            <Suspense fallback={<LanguageSwitcherFallback />}>
              <LanguageSwitcher />
            </Suspense>
            <CurrencySwitcher />
          </div>
        </div>
      </div>
      <div className="border-b border-ink-100 group-data-[scrolled]/header:border-transparent">
        <div className="container-page relative flex h-16 items-center justify-between gap-4 lg:h-20 lg:group-data-[scrolled]/header:h-16">
          <div className="flex items-center gap-2 lg:gap-8">
            <MobileDrawer destinations={meta.destinations} />
            {/* Below lg the logo is centred between the menu and search buttons (Figma Headers 55:1147). */}
            <Link href="/" aria-label={t("common.homeAria")} className="shrink-0 max-lg:absolute max-lg:start-1/2 max-lg:-translate-x-1/2 rtl:max-lg:translate-x-1/2">
              <Logo />
            </Link>
            <Suspense fallback={<MegaNav />}>
              <MegaNavWithData />
            </Suspense>
          </div>
          <div className="flex items-center gap-1 sm:gap-2">
            <MobileSearch destinations={meta.destinations} hubs={catalog.hubs} hotels={hotels} />
            <div className="hidden items-center gap-2 lg:flex">
              <FavouritesLink />
              <AccountMenu />
            </div>
          </div>
        </div>
      </div>
    </HeaderShell>
  );
}

/** Mega-menu content: destinations, the first featured trip and two properties, priced for the visitor's nationality. */
async function MegaNavWithData() {
  const locale = (await rootLocale()) as Locale;
  const nationality = await getNationality();
  const [home, properties] = await Promise.all([
    getHome(locale, nationality),
    getProperties({ sort: "recommended", per_page: 2 }, locale, nationality).catch(() => null),
  ]);
  return <MegaNav data={{ destinations: home.destinations, featuredTrip: home.featured_trips[0] ?? null, properties: properties?.data ?? [] }} />;
}
