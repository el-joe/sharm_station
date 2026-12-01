import { AppImage } from "@/components/ui/AppImage";
import { buttonClasses } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import type { Destination, DestinationSummary } from "@/lib/api/types";
import { useTranslations } from "next-intl";

/** Figma "Destination story" (Destinations index 121:326150): photo, display name, text, count, Explore button. */
export function DestinationCard({ destination: d, priority }: { destination: DestinationSummary & Partial<Pick<Destination, "description">>; priority?: boolean }) {
  const t = useTranslations("destinations");
  return (
    <article className="group relative flex h-full flex-col gap-4">
      <div className="relative aspect-[384/240] overflow-hidden rounded-image bg-ink-100">
        <AppImage src={d.image} alt="" fill preload={priority} sizes="(min-width: 1024px) 384px, (min-width: 640px) 50vw, 100vw" className="object-cover transition-transform duration-500 group-hover:scale-105" />
      </div>
      <h2 className="font-display text-[28px] font-semibold leading-9 text-ink-900">
        <Link href={`/destinations/${d.slug}`} className="after:absolute after:inset-0 after:rounded-image focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-primary-500">
          {d.name}
        </Link>
      </h2>
      {d.description && <p className="text-ink-700">{d.description}</p>}
      <p className="text-sm text-ink-700">{t("count", { count: d.trips_count })}</p>
      <span className={buttonClasses("outline", "lg", "pointer-events-none mt-auto self-start")} aria-hidden>
        {t("explore", { name: d.name })}
      </span>
    </article>
  );
}
