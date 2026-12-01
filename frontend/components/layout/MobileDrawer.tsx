"use client";

import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { buttonClasses } from "@/components/ui/Button";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { ArrowRight, Briefcase, CalendarCheck, ChevronDown, Heart, LogOut, Menu, MessageCircle, UserRound, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSwitchLocale } from "./LanguageSwitcher";
import { DRAWER_EXTRA, NAV_ITEMS } from "./nav";
import { useAuth } from "@/lib/auth";
import { useCurrency } from "@/lib/currency";
import type { CurrencyCode, DestinationSummary } from "@/lib/api/types";
import { useFavourites } from "@/lib/favourites";
import { whatsappHref } from "@/lib/site";
import { Logo } from "@/components/ui/Logo";
import { NationalityChip } from "@/components/nationality/NationalityChip";
import { cn } from "@/lib/utils";

type NavKey = (typeof NAV_ITEMS)[number]["key"];

/** Where a destination chip leads in each drawer section (sections without chips are plain links). */
const CHIP_HREF: Partial<Record<NavKey, (slug: string) => string>> = {
  trips: (s) => `/trips?destination=${s}`,
  packages: (s) => `/packages?destination=${s}`,
  accommodation: (s) => `/accommodation?destination=${s}`,
  destinations: (s) => `/destinations/${s}`,
};

/**
 * Mobile navigation drawer (Figma Global/Mobile Drawer, 55:164): full-screen sheet with the close
 * button and centred logo, accordion sections with destination chips, account links, WhatsApp,
 * and language / currency segmented controls.
 */
export function MobileDrawer({ destinations = [] }: { destinations?: DestinationSummary[] }) {
  const t = useTranslations();
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const [section, setSection] = useState<NavKey | null>("trips");
  const { status, isPartner, signOut } = useAuth();
  const favourites = useFavourites().list.length;
  const { currency, currencies, setCurrency } = useCurrency();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const close = () => setOpen(false);
  const rowClass = "flex min-h-12 w-full items-center gap-4 py-2 text-base text-ink-900 hover:text-primary-700";

  return (
    <>
      <button type="button" className="grid size-11 place-items-center rounded-full text-ink-900 hover:bg-ink-100 lg:hidden" onClick={() => setOpen(true)} aria-label={t("header.openMenu")} aria-expanded={open}>
        <Menu className="size-6" aria-hidden />
      </button>
      <dialog
        ref={ref}
        onClose={close}
        onClick={(e) => e.target === ref.current && close()}
        aria-label={t("header.menu")}
        className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-white p-0 text-ink-900 backdrop:bg-brand-navy-900/50 open:animate-fade-in md:w-[420px] [&:not([open])]:hidden"
      >
        <div className="flex h-full flex-col">
          <div className="relative flex h-16 shrink-0 items-center justify-center px-4">
            <button type="button" onClick={close} className="absolute start-4 grid size-11 place-items-center rounded-full hover:bg-ink-100" aria-label={t("common.close")}>
              <X className="size-6" aria-hidden />
            </button>
            <Link href="/" onClick={close} aria-label={t("common.homeAria")}>
              <Logo />
            </Link>
          </div>
          <div className="flex-1 overflow-y-auto px-4 pb-8">
            <nav aria-label={t("header.mainNav")}>
              <ul className="flex flex-col">
                {NAV_ITEMS.map((item) => {
                  const chip = CHIP_HREF[item.key];
                  const label = t(`nav.${item.key}`);
                  if (!chip || !destinations.length) {
                    return (
                      <li key={item.key} className="border-b border-ink-100">
                        <Link href={item.href} onClick={close} className="flex min-h-[53px] items-center text-base font-semibold hover:text-primary-700">
                          {label}
                        </Link>
                      </li>
                    );
                  }
                  const expanded = section === item.key;
                  const panelId = `drawer-${item.key}`;
                  return (
                    <li key={item.key} className="border-b border-ink-100">
                      <button
                        type="button"
                        aria-expanded={expanded}
                        aria-controls={panelId}
                        onClick={() => setSection(expanded ? null : item.key)}
                        className="flex min-h-[53px] w-full items-center justify-between text-start text-base font-semibold hover:text-primary-700"
                      >
                        {label}
                        <ChevronDown className={cn("size-5 transition-transform", expanded && "rotate-180")} aria-hidden />
                      </button>
                      <div id={panelId} hidden={!expanded} className="pb-4">
                        <ul className="flex flex-wrap gap-2">
                          {destinations.map((d) => (
                            <li key={d.slug}>
                              <Link href={chip(d.slug)} onClick={close} className="inline-flex h-9 items-center rounded-pill bg-primary-100 px-4 text-sm text-ink-900 hover:bg-ink-300/40">
                                {d.name}
                              </Link>
                            </li>
                          ))}
                        </ul>
                        <Link href={item.href} onClick={close} className="mt-4 inline-flex items-center gap-2 font-semibold text-primary-700 hover:underline">
                          {t(`drawer.all.${item.key as "trips"}`)}
                          <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
                        </Link>
                      </div>
                    </li>
                  );
                })}
                {DRAWER_EXTRA.map((item) => (
                  <li key={item.key} className="border-b border-ink-100">
                    <Link href={item.href} onClick={close} className="flex min-h-[53px] items-center text-base font-semibold hover:text-primary-700">
                      {t(`nav.${item.key}`)}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <ul className="mt-8 flex flex-col">
              <li>
                <Link href="/account/favourites" onClick={close} className={rowClass}>
                  <Heart className="size-5" aria-hidden />
                  {t("header.favourites")}
                  {favourites > 0 && <span className="rounded-pill bg-cta-600 px-2 text-xs font-bold leading-5 text-white">{favourites}</span>}
                </Link>
              </li>
              {status === "authenticated" ? (
                <>
                  <li>
                    <Link href="/account/bookings" onClick={close} className={rowClass}>
                      <CalendarCheck className="size-5" aria-hidden />
                      {t("header.myBookings")}
                    </Link>
                  </li>
                  {isPartner && (
                    <li>
                      <Link href="/partner" onClick={close} className={rowClass}>
                        <Briefcase className="size-5" aria-hidden />
                        {t("header.partnerPanel")}
                      </Link>
                    </li>
                  )}
                  <li>
                    <button
                      type="button"
                      className={rowClass}
                      onClick={async () => {
                        close();
                        await signOut();
                      }}
                    >
                      <LogOut className="size-5" aria-hidden />
                      {t("header.signOut")}
                    </button>
                  </li>
                </>
              ) : (
                <li>
                  <Link href="/sign-in" onClick={close} className={rowClass}>
                    <UserRound className="size-5" aria-hidden />
                    {t("header.signIn")}
                  </Link>
                </li>
              )}
            </ul>

            <a href={whatsappHref()} target="_blank" rel="noopener noreferrer" className={buttonClasses("primary", "md", "mt-6 h-[52px] w-full gap-2")}>
              <MessageCircle className="size-5" aria-hidden />
              {t("header.whatsapp")}
            </a>

            <div className="mt-6">
              <p className="mb-2 text-sm text-ink-700">{t("header.nationality")}</p>
              <NationalityChip className="border border-ink-300" variant="sheet" />
            </div>

            {/* usePathname (language switch) must sit inside Suspense so the header can prerender. */}
            <Suspense fallback={<DrawerLanguage locale={locale} label={t("header.language")} />}>
              <DrawerLanguageSwitch locale={locale} label={t("header.language")} />
            </Suspense>
            <div className="mt-6">
              <p className="mb-2 text-sm text-ink-700">{t("header.currency")}</p>
              <SegmentedControl
                label={t("header.currency")}
                value={currency}
                onChange={(c) => setCurrency(c as CurrencyCode)}
                options={currencies.map((c) => ({ value: c.code, label: c.symbol && c.symbol !== c.code ? `${c.code} ${c.symbol}` : c.code }))}
                className="rounded-pill [&>button]:rounded-pill [&>button]:text-sm"
              />
              <p className="mt-2 text-xs text-ink-500">{t("drawer.convertedFromEur")}</p>
            </div>
          </div>
        </div>
      </dialog>
    </>
  );
}

function DrawerLanguage({ locale, label, pending, onChange }: { locale: string; label: string; pending?: boolean; onChange?: (locale: string) => void }) {
  return (
    <div className={cn("mt-6", pending && "opacity-60")}>
      <p className="mb-2 text-sm text-ink-700">{label}</p>
      <SegmentedControl
        label={label}
        value={locale}
        onChange={(l) => onChange?.(l)}
        options={routing.locales.map((l) => ({ value: l, label: l.toUpperCase() }))}
        className="rounded-pill [&>button]:rounded-pill"
      />
    </div>
  );
}

function DrawerLanguageSwitch({ locale, label }: { locale: string; label: string }) {
  const { pending, switchTo } = useSwitchLocale();
  return <DrawerLanguage locale={locale} label={label} pending={pending} onChange={switchTo} />;
}
