"use client";

import { HeroSearchCard } from "@/components/home/HeroSearchCard";
import type { HotelSuggestion } from "@/components/ui/locationGroups";
import { usePathname } from "@/i18n/navigation";
import type { DestinationSummary, TransferHub } from "@/lib/api/types";
import { Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

/**
 * Mobile header search (Figma Headers 55:1147 + "Search sheet open" 68:20730): a search button
 * that opens a full-screen sheet with the hero search (Trips, Nile, Packages, Accommodation, Transfers).
 */
export function MobileSearch({ destinations, hubs, hotels }: { destinations: DestinationSummary[]; hubs: TransferHub[]; hotels: HotelSuggestion[] }) {
  const t = useTranslations("header");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();

  // Close on navigation (render-time reset instead of an effect).
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={t("search")} aria-expanded={open} className="grid size-11 place-items-center rounded-full text-ink-900 hover:bg-ink-100 lg:hidden">
        <Search className="size-6" aria-hidden />
      </button>
      <dialog
        ref={ref}
        onClose={() => setOpen(false)}
        aria-label={t("search")}
        className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-white p-0 text-ink-900 open:animate-fade-in [&:not([open])]:hidden"
      >
        <div className="flex h-full flex-col">
          <div className="flex h-16 shrink-0 items-center gap-3 px-4">
            <button type="button" onClick={() => setOpen(false)} aria-label={t("closeSearch")} className="grid size-11 place-items-center rounded-full border border-ink-300 hover:bg-ink-100">
              <X className="size-5" aria-hidden />
            </button>
            <h2 className="text-lg font-semibold">{t("search")}</h2>
          </div>
          <div className="flex-1 overflow-y-auto px-4 pb-6" onSubmitCapture={() => setTimeout(() => setOpen(false), 0)}>
            {open && <HeroSearchCard destinations={destinations} hubs={hubs} hotels={hotels} />}
          </div>
        </div>
      </dialog>
    </>
  );
}
