import { buttonClasses } from "@/components/ui/Button";
import { PageIntro } from "@/components/ui/PageIntro";
import { Link } from "@/i18n/navigation";
import { pageMetadata } from "@/lib/seo";
import { Sun } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { locale as rootLocale } from "next/root-params";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await rootLocale();
  const t = await getTranslations("maintenance");
  return pageMetadata({ locale, path: "/maintenance", title: t("metaTitle"), description: t("intro"), noindex: true });
}

/**
 * Site maintenance (Figma "Maintenance / Desktop"). Served for every page while MAINTENANCE_MODE=true (proxy.ts);
 * also reachable directly so the copy can be reviewed.
 */
export default async function MaintenancePage() {
  const t = await getTranslations("maintenance");
  return (
    <div className="container-page pb-16">
      <PageIntro crumbs={[{ label: t("crumb") }]} title={t("title")} subtitle={t("intro")} />
      <Sun className="size-[72px] text-ink-900" strokeWidth={1} aria-hidden />
      <p className="mt-6 inline-flex h-8 items-center rounded-pill bg-primary-100 px-3 text-xs font-semibold text-primary-700">{t("badge")}</p>
      <section aria-labelledby="maintenance-card" className="mt-6 max-w-[640px] rounded-card border border-ink-300 bg-white p-6">
        <h2 id="maintenance-card" className="font-display text-2xl font-semibold text-ink-900 lg:text-[28px] lg:leading-9">{t("cardTitle")}</h2>
        <p className="mt-3 text-ink-700">{t("cardText")}</p>
        <div className="mt-4 rounded-image bg-primary-100 p-4">
          <p className="font-semibold text-ink-900">{t("travellingTitle")}</p>
          <p className="mt-1 text-sm text-ink-700">{t("travellingText")}</p>
        </div>
        <div className="mt-4 flex flex-col gap-3">
          <Link href="/" className={buttonClasses("cta", "lg", "w-full")}>{t("tryAgain")}</Link>
          <Link href="/contact" className={buttonClasses("outline", "lg", "w-full")}>{t("contact")}</Link>
        </div>
        <p className="mt-4 text-xs text-ink-700">{t("urgent")}</p>
      </section>
      <p className="mt-6 text-sm text-ink-700">{t("signoff")}</p>
    </div>
  );
}
