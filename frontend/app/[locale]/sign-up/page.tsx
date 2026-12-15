import { AuthForm, AuthSwitch } from "@/components/account/AuthForm";
import { AuthShell } from "@/components/account/AuthShell";
import { SocialSignIn } from "@/components/account/SocialSignIn";
import { getMeta } from "@/lib/api/server";
import type { Locale } from "@/lib/api/types";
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
  const [t, meta] = await Promise.all([getTranslations("auth"), rootLocale().then((locale) => getMeta(locale as Locale))]);
  return (
    <AuthShell
      crumb={t("signUpLink")}
      title={t("signUpHeading")}
      intro={t("signUpIntro")}
      panelTitle={t("signUpPanel")}
      photo={{ src: "/images/luxor.webp", title: t("signUpStoryTitle"), text: t("signUpStoryText") }}
      below={<AuthSwitch mode="sign-up" />}
    >
      <SocialSignIn googleClientId={meta.settings.google_client_id} appleClientId={meta.settings.apple_client_id} facebookAppId={meta.settings.facebook_app_id} />
      <AuthForm mode="sign-up" embedded />
    </AuthShell>
  );
}
