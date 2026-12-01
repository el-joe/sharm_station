import { buttonClasses } from "@/components/ui/Button";
import { PageIntro } from "@/components/ui/PageIntro";
import { Link } from "@/i18n/navigation";
import { tocFromHtml, type ContentPage, type PageSlug } from "@/lib/api/content";
import { RichHtml } from "./RichHtml";
import { getFormatter, getTranslations } from "next-intl/server";
import { Fragment, type ReactNode } from "react";

const LEGAL_LINKS: { slug: PageSlug; key: "terms" | "privacy" | "cancellation" | "cookiePolicy" }[] = [
  { slug: "booking-terms", key: "terms" },
  { slug: "cancellation-policy", key: "cancellation" },
  { slug: "privacy", key: "privacy" },
  { slug: "cookie-policy", key: "cookiePolicy" },
];

/** Legal page (Figma "Cancellation policy" / "Booking terms" / "Privacy notice"): intro, "On this page" panel with related legal links, policy sections, questions panel. */
export async function StaticDoc({ doc, crumb, aside, after }: { doc: ContentPage; crumb: string; aside?: ReactNode; after?: ReactNode }) {
  const slug = doc.slug;
  const toc = tocFromHtml(doc.body_html);
  const [t, tf, format] = await Promise.all([getTranslations("legal"), getTranslations("footer"), getFormatter()]);
  const legal = LEGAL_LINKS.some((l) => l.slug === slug);
  const related = LEGAL_LINKS.filter((l) => l.slug !== slug);
  return (
    <div className="container-page pb-16">
      <PageIntro crumbs={legal ? [{ label: t("crumb") }, { label: crumb }] : [{ label: crumb }]} title={doc.title} subtitle={doc.intro}>
        {legal && doc.updated_at && <p className="mt-3 text-sm text-ink-500">{t("lastUpdated", { date: format.dateTime(new Date(doc.updated_at), { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) })}</p>}
      </PageIntro>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[264px_minmax(0,1fr)] lg:gap-12">
        <aside className="lg:sticky lg:top-32 lg:self-start">
          {toc.length > 0 && (
            <nav aria-label={t("onThisPage")} className="rounded-card border border-ink-100 bg-white p-6">
              <h2 className="font-display text-xl font-semibold text-ink-900 lg:text-2xl">{t("onThisPage")}</h2>
              <ol className="mt-4 flex flex-col gap-1 text-sm">
                {toc.map((s) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`} className="block rounded-control py-1.5 text-primary-700 hover:underline">
                      {s.heading}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          )}
          {legal && (
            <nav aria-label={t("related")} className="mt-4">
              <ul className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-ink-700">
                {related.map((l, i) => (
                  <Fragment key={l.slug}>
                    {i > 0 && <li aria-hidden>·</li>}
                    <li>
                      <Link href={`/${l.slug}`} className="inline-flex min-h-6 items-center hover:text-primary-700 hover:underline">{tf(l.key)}</Link>
                    </li>
                  </Fragment>
                ))}
              </ul>
            </nav>
          )}
          {aside}
        </aside>
        <article className="min-w-0">
          <RichHtml html={doc.body_html} />
          {after}
          <div className="mt-8 rounded-card border border-ink-100 bg-white p-6">
            <h2 className="font-display text-xl font-semibold text-ink-900 lg:text-2xl">{legal ? t("policyQuestionsTitle") : t("questionsTitle")}</h2>
            <p className="mt-3 text-sm text-ink-700">{legal ? t("policyQuestionsText") : t("questionsText")}</p>
            <Link href="/contact" className={buttonClasses(legal ? "outline" : "cta", "lg", "mt-4 w-full sm:w-auto")}>{legal ? t("supportCta") : t("contactCta")}</Link>
          </div>
        </article>
      </div>
    </div>
  );
}
