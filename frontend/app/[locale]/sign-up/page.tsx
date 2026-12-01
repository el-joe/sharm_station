import { AuthForm, AuthSwitch } from "@/components/account/AuthForm";
import { AuthShell } from "@/components/account/AuthShell";
import { pageMetadata } from "@/lib/seo";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { locale as rootLocale } from "next/root-params";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await rootLocale();
  const t = await getTranslations("auth");
  return pageMetadata({ locale, path: "/sign-up", title: t("signUpTitle"), description: t("subtitle"), noindex: true });
}

/** Create an account (Figma "Sign up / Desktop", 121:323913). */
export default async function Page() {
  const t = await getTranslations("auth");
  return (
    <AuthShell
      crumb={t("signUpLink")}
      title={t("signUpHeading")}
      intro={t("signUpIntro")}
      panelTitle={t("signUpPanel")}
      photo={{ src: "/images/luxor.webp", title: t("signUpStoryTitle"), text: t("signUpStoryText") }}
      below={<AuthSwitch mode="sign-up" />}
    >
      <AuthForm mode="sign-up" embedded />
    </AuthShell>
  );
}
