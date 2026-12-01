"use client";

import { RoomCard } from "@/components/accommodation/RoomCard";
import { TripCard } from "@/components/trips/TripCard";
import { buttonClasses } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Link } from "@/i18n/navigation";
import { useFavourites } from "@/lib/favourites";
import { Heart } from "lucide-react";
import { useTranslations } from "next-intl";

/** /account/favourites: cards saved with the heart toggle (localStorage snapshot). */
export function FavouritesList() {
  const t = useTranslations("account.favourites");
  const { list, remove } = useFavourites();

  if (list.length === 0) {
    return (
      <EmptyState
        className="mt-8"
        icon={<Heart aria-hidden />}
        title={t("emptyTitle")}
        text={t("emptyText")}
        action={<Link href="/destinations" className={buttonClasses("cta", "md")}>{t("explore")}</Link>}
      />
    );
  }

  const removeBtn = (key: string) => (
    <button type="button" onClick={() => remove(key)} className="mt-3 inline-flex min-h-11 items-center gap-2 self-start px-4 text-sm font-semibold text-primary-700 hover:text-error">
      <Heart className="size-4 fill-current" aria-hidden /> {t("remove")}
    </button>
  );

  return (
    <div className="mt-2 flex flex-col gap-8">
      <p className="inline-flex self-start rounded-pill bg-primary-100 px-3 py-1.5 text-xs font-medium text-primary-700">
        {t("count", { count: list.length })}
        <span className="sr-only">. {t("deviceNote")}</span>
      </p>
      <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-label={t("listLabel")}>
        {list.map((f) => (
          <li key={f.key} className="flex flex-col">
            {f.kind === "trip" ? <TripCard trip={f.item} className="flex-1" /> : <RoomCard room={f.item} className="flex-1" />}
            {removeBtn(f.key)}
          </li>
        ))}
      </ul>
      <section className="rounded-card border border-ink-300 bg-white p-6" aria-labelledby="fav-cta">
        <h2 id="fav-cta" className="font-display text-[28px] font-semibold leading-9 text-ink-900">{t("ctaTitle")}</h2>
        <p className="mt-1 text-ink-700">{t("ctaText")}</p>
        <Link href="/destinations" className={buttonClasses("outline", "md", "mt-4")}>{t("explore")}</Link>
        <p className="mt-3 text-xs text-ink-500">{t("deviceNote")}</p>
      </section>
    </div>
  );
}
