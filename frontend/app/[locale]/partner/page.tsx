import { PartnerDashboard } from "@/components/partner/PartnerDashboard";
import { pageMetadata } from "@/lib/seo";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { locale as rootLocale } from "next/root-params";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await rootLocale();
  const t = await getTranslations("partnerPanel.dashboard");
  return pageMetadata({ locale, path: "/partner", title: t("metaTitle"), description: t("metaTitle"), noindex: true });
}

export default function Page() {
  return <PartnerDashboard />;
}
