import { ForgotPasswordForm } from "@/components/account/ForgotPasswordForm";
import { pageMetadata } from "@/lib/seo";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { locale as rootLocale } from "next/root-params";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await rootLocale();
  const t = await getTranslations("passwordReset");
  return pageMetadata({ locale, path: "/forgot-password", title: t("forgotTitle"), description: t("forgotText"), noindex: true });
}

/** /forgot-password: e-mails a link to choose a new password (always the same neutral answer). */
export default function Page() {
  return <ForgotPasswordForm />;
}
