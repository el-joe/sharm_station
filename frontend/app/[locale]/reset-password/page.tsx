import { AuthShell } from "@/components/account/AuthShell";
import { ResetPasswordForm } from "@/components/account/ResetPasswordForm";
import { pageMetadata } from "@/lib/seo";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { locale as rootLocale } from "next/root-params";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await rootLocale();
  const t = await getTranslations("passwordReset");
  return pageMetadata({ locale, path: "/reset-password", title: t("resetTitle"), description: t("resetText"), noindex: true });
}

/** /reset-password?token=&email=: target of the welcome and forgot-password e-mails (API §5). */
export default async function Page() {
  const t = await getTranslations("passwordReset");
  return (
    <AuthShell crumb={t("newCrumb")} crumbs={[{ label: t("crumb"), href: "/forgot-password" }]} title={t("resetHeading")} panelTitle={t("resetTitle")}>
      <p className="mb-4 text-ink-700">{t("resetText")}</p>
      <ResetPasswordForm />
    </AuthShell>
  );
}
