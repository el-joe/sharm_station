"use client";

import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";

const ITEMS = [
  { href: "/account/bookings", key: "bookings" },
  { href: "/account/favourites", key: "favourites" },
  { href: "/account/profile", key: "profile" },
] as const;

/** Pill navigation between account sections (Figma "Customer account"). */
export function AccountNav() {
  const t = useTranslations("account.nav");
  const pathname = usePathname();
  return (
    <nav aria-label={t("label")} className="no-scrollbar -mx-4 mt-5 overflow-x-auto px-4">
      <ul className="flex gap-2">
        {ITEMS.map((item) => {
          const active = pathname.startsWith(item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex h-8 items-center rounded-pill border px-3 text-xs font-medium whitespace-nowrap",
                  active ? "border-primary-700 bg-primary-100 font-semibold text-primary-700" : "border-transparent bg-primary-100 text-primary-700 hover:border-primary-500",
                )}
              >
                {t(item.key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
