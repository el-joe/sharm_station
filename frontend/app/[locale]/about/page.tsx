import { AboutView } from "@/components/content/AboutView";
import { getPage } from "@/lib/api/content";
import type { Locale } from "@/lib/api/types";
import { pageMetadata } from "@/lib/seo";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await rootLocale()) as Locale;
  const doc = await getPage("about", locale);
  return pageMetadata({ locale, path: "/about", title: (await getTranslations("about"))("metaTitle"), description: doc?.seo.description ?? "", image: "/images/nile-cruise.webp" });
}

export default async function Page() {
  const locale = (await rootLocale()) as Locale;
  const [t, doc] = await Promise.all([getTranslations("about"), getPage("about", locale)]);
  if (!doc) notFound();
  return <AboutView doc={doc} crumb={t("crumb")} />;
}
