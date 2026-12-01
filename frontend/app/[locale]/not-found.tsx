import { NotFoundSearch } from "@/components/content/NotFoundSearch";
import { buttonClasses } from "@/components/ui/Button";
import { PageIntro } from "@/components/ui/PageIntro";
import { Link } from "@/i18n/navigation";
import { getMeta } from "@/lib/api/server";
import type { Locale } from "@/lib/api/types";
import { getLocale, getTranslations } from "next-intl/server";

/** 404 (Figma "404 · Page not found"): intro, large error code, destination search, three starting points. */
export default async function NotFound() {
  const [t, locale] = await Promise.all([getTranslations("notFound"), getLocale()]);
  const destinations = await getMeta(locale as Locale)
    .then((m) => m.destinations.map((d) => ({ slug: d.slug, name: d.name })))
    .catch(() => []);
  const starts = [
    { key: "trips", href: "/trips" },
    { key: "nile", href: "/nile" },
    { key: "packages", href: "/packages" },
  ] as const;
  return (
    <div className="container-page pb-16">
      <PageIntro crumbs={[{ label: t("crumb") }]} title={t("title")} subtitle={t("text")} />
      <p aria-hidden className="font-display text-[120px] font-normal leading-none text-primary-700 lg:text-[176px]">404</p>
      <div className="mt-8">
        <NotFoundSearch destinations={destinations} />
      </div>
      <h2 className="text-h3 mt-8 text-ink-900">{t("startTitle")}</h2>
      <ul className="mt-8 grid gap-6 md:grid-cols-3">
        {starts.map((s) => (
          <li key={s.key} className="flex flex-col items-stretch sm:items-start rounded-card border border-ink-100 bg-white p-6">
            <h3 className="font-display text-xl font-semibold text-ink-900 lg:text-2xl">{t(`starts.${s.key}.title`)}</h3>
            <span className="mt-4 inline-flex h-8 items-center rounded-pill bg-primary-100 px-3 text-xs font-semibold text-primary-700">{t(`starts.${s.key}.tag`)}</span>
            <p className="mt-4 text-ink-700">{t(`starts.${s.key}.text`)}</p>
            <Link href={s.href} className={buttonClasses("outline", "lg", "mt-4 w-full sm:w-auto")}>{t(`starts.${s.key}.cta`)}</Link>
          </li>
        ))}
      </ul>
      <p className="mt-8 text-sm text-ink-700">{t("existing")}</p>
      <Link href="/contact" className={buttonClasses("ghost", "lg", "mt-6")}>{t("support")}</Link>
    </div>
  );
}
