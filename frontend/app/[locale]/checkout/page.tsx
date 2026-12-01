import { BookingProgress } from "@/components/booking/BookingProgress";
import { CheckoutForm } from "@/components/booking/CheckoutForm";
import { pageMetadata } from "@/lib/seo";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { locale as rootLocale } from "next/root-params";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await rootLocale();
  const t = await getTranslations("checkout");
  return pageMetadata({ locale, path: "/checkout", title: t("title"), description: t("leadText"), noindex: true });
}

/** Checkout step 2 "Your details" (Figma "Checkout · Step 2 · Your details", 121:325338). */
export default async function CheckoutPage() {
  const t = await getTranslations("checkout");
  return (
    <div className="container-page pb-16 pt-8 lg:pb-20 lg:pt-12">
      <p className="text-sm text-ink-700">{t("crumb")}</p>
      <h1 className="text-h1 mt-6 text-ink-900 lg:mt-8">{t("heading")}</h1>
      <p className="mt-3 text-ink-700 lg:text-lg">{t("intro")}</p>
      <BookingProgress current={2} className="mb-8 mt-8" />
      <CheckoutForm />
    </div>
  );
}
