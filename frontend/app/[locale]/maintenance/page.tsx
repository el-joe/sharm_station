import { buttonClasses } from "@/components/ui/Button";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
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
  const [t, tc] = await Promise.all([getTranslations("maintenance"), getTranslations("common")]);
  return (
    <div className="container-page py-8 lg:py-12">
      <Breadcrumbs className="text-ink-700" label={tc("breadcrumbs")} items={[{ label: tc("home"), href: "/" }, { label: t("crumb") }]} />
      <h1 className="text-h1 mt-3 text-ink-900">{t("title")}</h1>
      <p className="mt-2 max-w-2xl text-ink-700 lg:text-lg">{t("intro")}</p>
      <Sun className="mt-8 size-10 text-ink-900" strokeWidth={1.25} aria-hidden />
      <p className="mt-6 inline-flex rounded-pill bg-primary-100 px-3 py-1 text-xs font-medium text-ink-900">{t("badge")}</p>
      <section aria-labelledby="maintenance-card" className="mt-4 max-w-xl rounded-card border border-ink-100 bg-white p-6">
        <h2 id="maintenance-card" className="text-h3 text-ink-900">{t("cardTitle")}</h2>
        <p className="mt-3 text-ink-700">{t("cardText")}</p>
        <div className="mt-4 rounded-image bg-primary-100 p-4">
          <p className="font-semibold text-ink-900">{t("travellingTitle")}</p>
          <p className="mt-1 text-sm text-ink-700">{t("travellingText")}</p>
        </div>
        <div className="mt-4 flex flex-col gap-3">
          <Link href="/" className={buttonClasses("cta", "md", "w-full")}>{t("tryAgain")}</Link>
          <Link href="/contact" className={buttonClasses("outline", "md", "w-full")}>{t("contact")}</Link>
        </div>
        <p className="mt-4 text-xs text-ink-700">{t("urgent")}</p>
      </section>
      <p className="mt-6 text-sm text-ink-700">{t("signoff")}</p>
    </div>
  );
}
