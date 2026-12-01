import { FaqBrowser } from "@/components/content/FaqBrowser";
import { buttonClasses } from "@/components/ui/Button";
import { PageIntro } from "@/components/ui/PageIntro";
import { Link } from "@/i18n/navigation";
import { getFaqs, htmlToText } from "@/lib/api/content";
import type { Locale } from "@/lib/api/types";
import { pageMetadata } from "@/lib/seo";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { locale as rootLocale } from "next/root-params";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await rootLocale();
  const t = await getTranslations("faqPage");
  return pageMetadata({ locale, path: "/faq", title: t("metaTitle"), description: t("subtitle") });
}

export default async function Page() {
  const locale = (await rootLocale()) as Locale;
  const [t, categories] = await Promise.all([getTranslations("faqPage"), getFaqs(locale)]);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: categories.flatMap((c) => c.items.map((i) => ({ "@type": "Question", name: i.question, acceptedAnswer: { "@type": "Answer", text: htmlToText(i.answer_html) } }))),
  };
  return (
    <div className="container-page pb-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <PageIntro crumbs={[{ label: t("crumb") }]} title={t("title")} subtitle={t("subtitle")} />
      <FaqBrowser categories={categories.map((c) => ({ ...c, items: c.items.map((i) => ({ ...i, text: htmlToText(i.answer_html) })) }))} />
      <section className="mt-8 rounded-card border border-ink-100 bg-white p-6" aria-labelledby="still-h">
        <h2 id="still-h" className="font-display text-xl font-semibold text-ink-900 lg:text-2xl">{t("stillTitle")}</h2>
        <p className="mt-3 text-sm text-ink-700">{t("stillText")}</p>
        <Link href="/contact" className={buttonClasses("cta", "lg", "mt-4 w-full sm:w-auto")}>{t("contactCta")}</Link>
      </section>
    </div>
  );
}
