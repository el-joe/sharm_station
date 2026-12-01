import { AuthForm, AuthSwitch } from "@/components/account/AuthForm";
import { AuthShell } from "@/components/account/AuthShell";
import { pageMetadata } from "@/lib/seo";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { locale as rootLocale } from "next/root-params";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await rootLocale();
  const t = await getTranslations("auth");
  return pageMetadata({ locale, path: "/sign-in", title: t("signInTitle"), description: t("subtitle"), noindex: true });
}

/** Sign in (Figma "Sign in / Desktop", 121:323977). */
export default async function Page() {
  const t = await getTranslations("auth");
  return (
    <AuthShell
      crumb={t("signInTitle")}
      title={t("signInHeading")}
      intro={t("signInIntro")}
      panelTitle={t("signInPanel")}
      photo={{ src: "/images/aswan.webp", title: t("signInStoryTitle"), text: t("signInStoryText") }}
      below={<AuthSwitch mode="sign-in" />}
    >
      <AuthForm mode="sign-in" embedded />
    </AuthShell>
  );
}
