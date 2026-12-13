"use client";

import { AppImage } from "@/components/ui/AppImage";
import { Link } from "@/i18n/navigation";
import type { Offer, OfferTheme } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import AutoScroll from "embla-carousel-auto-scroll";
import useEmblaCarousel from "embla-carousel-react";
import { WheelGesturesPlugin } from "embla-carousel-wheel-gestures";
import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type CSSProperties, type ReactNode } from "react";

const fade = "linear-gradient(to right, transparent 0, black 4%, black 96%, transparent 100%)";

// Same stops as backend App\Enums\OfferTheme::colors().
const THEMES: Record<OfferTheme, { bg: string; shadow: string }> = {
  ocean: { bg: "linear-gradient(135deg, #3b82f6, #1e3a9e)", shadow: "0 18px 40px -18px rgb(30 58 158 / 0.55)" },
  navy: { bg: "linear-gradient(135deg, #1a2370, #070a39)", shadow: "0 18px 40px -18px rgb(7 10 57 / 0.55)" },
  sunset: { bg: "linear-gradient(135deg, #f59e42, #c2410c)", shadow: "0 18px 40px -18px rgb(194 65 12 / 0.55)" },
};

// 14-point starburst on a 100×100 box.
const STAR = Array.from({ length: 28 }, (_, i) => {
  const r = i % 2 ? 43 : 50;
  const a = (Math.PI * i) / 14 - Math.PI / 2;
  return `${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}`;
}).join(" ");

/**
 * "Offers for you" from the Penpot page "Hero slider + Offers — v1": large admin cards with cut-out art rising
 * above the card, on a rail that loops on its own (same behaviour as the "Trending now" destinations rail).
 */
export function OffersSection({ offers }: { offers: Offer[] }) {
  const t = useTranslations("home.offers");
  const [plugins] = useState(() => {
    const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const wheel = WheelGesturesPlugin();
    return reduced ? [wheel] : [wheel, AutoScroll({ speed: 0.7, startDelay: 800, stopOnInteraction: false, stopOnMouseEnter: true, stopOnFocusIn: true })];
  });
  const [viewportRef] = useEmblaCarousel({ loop: true, dragFree: true, align: "start" }, plugins);
  if (!offers.length) return null;
  // The loop needs more track than the widest screen, so the set is repeated; copies are hidden from AT and Tab.
  const slides = Array.from({ length: Math.max(2, Math.ceil(6 / offers.length)) }, () => offers).flat();

  return (
    <section className="overflow-hidden bg-white pb-12 pt-4 lg:pb-20 lg:pt-6" aria-labelledby="offers-title">
      <div className="container-page">
        <h2 id="offers-title" className="text-h2 text-ink-900">
          {t("title")}
        </h2>
        <span className="mt-3 block h-1 w-16 rounded-full bg-gradient-to-r from-primary-700 to-brand-500" aria-hidden />
      </div>
      <div ref={viewportRef} className="cursor-grab overflow-hidden active:cursor-grabbing" style={{ maskImage: fade, WebkitMaskImage: fade }}>
        <ul className="flex touch-pan-y pb-10 pt-14 lg:pb-12">
          {slides.map((offer, i) => {
            const copy = i >= offers.length;
            return (
              <li key={`${offer.id}-${i}`} className="w-[310px] shrink-0 ps-4 md:w-[460px] md:ps-5 lg:w-[540px] lg:ps-6" aria-hidden={copy || undefined}>
                <OfferLink
                  href={offer.link}
                  tabIndex={copy ? -1 : undefined}
                  className="group relative flex h-full min-h-[210px] select-none flex-col items-start rounded-[24px] p-6 text-white transition-transform duration-300 hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 motion-reduce:hover:translate-y-0 md:min-h-[260px] md:p-7 lg:min-h-[290px] lg:p-8"
                  style={{ background: THEMES[offer.theme].bg, boxShadow: THEMES[offer.theme].shadow }}
                >
                  <span className="relative z-10 max-w-[52%] font-display text-2xl font-semibold leading-tight md:text-[28px] lg:text-[32px]">{offer.title}</span>
                  {offer.subtitle && <span className="relative z-10 mt-2 max-w-[52%] text-sm leading-relaxed text-white/85 md:text-base">{offer.subtitle}</span>}
                  <span
                    className={cn(
                      "relative z-10 mt-auto inline-flex items-center gap-1.5 rounded-pill px-5 py-2.5 text-sm font-bold transition-colors md:px-6 md:py-3 md:text-[15px]",
                      offer.theme === "sunset" ? "bg-white text-[#c2410c]" : "bg-[#f2b33d] text-brand-navy-900",
                    )}
                  >
                    {offer.cta_label}
                    <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" strokeWidth={2.5} aria-hidden />
                  </span>
                  {offer.image && (
                    // Taller than the card so the art rises above its top; clipped only at the bottom corner.
                    <span className="pointer-events-none absolute bottom-0 right-0 h-[calc(100%+56px)] w-[52%] overflow-hidden rounded-br-[20px]" aria-hidden>
                      <span className="absolute inset-x-0 bottom-2 top-0 origin-bottom transition-transform duration-500 group-hover:scale-[1.04] motion-reduce:group-hover:scale-100">
                        <AppImage src={offer.image} alt="" fill sizes="(min-width: 1024px) 280px, (min-width: 768px) 240px, 170px" className="object-contain object-right-bottom drop-shadow-[0_12px_18px_rgb(0_0_0/0.25)]" />
                      </span>
                    </span>
                  )}
                  {offer.badge && (
                    <span className="absolute -bottom-5 -right-2 size-[124px] md:size-[170px] lg:-bottom-6 lg:-right-3 lg:size-[200px]">
                      <span className="sr-only">{t("discount", { value: offer.badge })}</span>
                      <Sticker value={offer.badge} upTo={t("upTo")} off={t("off")} />
                    </span>
                  )}
                </OfferLink>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

function OfferLink({ href, className, style, tabIndex, children }: { href: string; className: string; style: CSSProperties; tabIndex?: number; children: ReactNode }) {
  return /^https?:\/\//.test(href) ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className} style={style} tabIndex={tabIndex} draggable={false}>
      {children}
    </a>
  ) : (
    <Link href={href} className={className} style={style} tabIndex={tabIndex} draggable={false}>
      {children}
    </Link>
  );
}

/** "Up to X off" sticker, drawn as a vector so its words are translated. */
function Sticker({ value, upTo, off }: { value: string; upTo: string; off: string }) {
  return (
    <svg viewBox="0 0 100 100" className="size-full -rotate-[10deg] drop-shadow-[0_10px_16px_rgb(0_0_0/0.25)]" aria-hidden>
      <polygon points={STAR} fill="#e8364e" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
      <g transform="rotate(-8 50 28)">
        <rect x="27" y="20.5" width="46" height="13" rx="2" fill="#f59e0b" />
        <text x="50" y="30" textAnchor="middle" fontSize="7.5" fontWeight="800" fill="#fff" letterSpacing="0.8" className="uppercase">
          {upTo}
        </text>
      </g>
      <text x="50" y="62" textAnchor="middle" fontSize={value.length > 3 ? 20 : 27} fontWeight="900" fill="#fff">
        {value}
      </text>
      <text x="50" y="77" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#fff" letterSpacing="2" className="uppercase">
        {off}
      </text>
    </svg>
  );
}
