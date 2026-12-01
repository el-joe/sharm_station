import { AppImage } from "@/components/ui/AppImage";
import { buttonClasses } from "@/components/ui/Button";
import { PageIntro } from "@/components/ui/PageIntro";
import { Link } from "@/i18n/navigation";
import { htmlToText, type ContentPage } from "@/lib/api/content";
import { cn } from "@/lib/utils";
import { getTranslations } from "next-intl/server";
import { RichHtml } from "./RichHtml";

type Section = { id: string; heading: string; html: string };

/** Splits the CMS body into its <h2 id> sections (heading text + the HTML that follows it). */
function splitSections(html: string): { lead: string; sections: Section[] } {
  const parts = html.split(/(?=<h2\b)/i);
  const lead = parts[0].startsWith("<h2") ? "" : parts.shift() ?? "";
  const sections = parts.map((part, i) => {
    const m = part.match(/^<h2\b([^>]*)>([\s\S]*?)<\/h2>/i);
    const id = m?.[1].match(/\bid="([^"]+)"/)?.[1] ?? `section-${i + 1}`;
    return { id, heading: m ? htmlToText(m[2]).trim() : "", html: m ? part.slice(m[0].length).trim() : part };
  });
  return { lead, sections };
}

/** List items of a section become value cards: "Title: text" → heading + description. */
function listCards(html: string): { title: string; text: string }[] {
  return [...html.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].map((m) => {
    const text = htmlToText(m[1]).trim();
    const idx = text.indexOf(": ");
    if (idx > 0 && idx < 60) return { title: text.slice(0, idx), text: text.slice(idx + 2).replace(/^./, (c) => c.toUpperCase()) };
    return { title: "", text };
  });
}

const withoutLists = (html: string) => html.replace(/<(ul|ol)\b[\s\S]*?<\/\1>/gi, "").trim();

function Card({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-card border border-ink-100 bg-white p-6">
      {title && <h3 className="font-display text-xl font-semibold text-ink-900 lg:text-2xl">{title}</h3>}
      <p className={cn("text-sm text-ink-700", title && "mt-3")}>{text}</p>
    </div>
  );
}

/**
 * About us (Figma "About us"): intro, wide photo, operator story beside a photo, value cards,
 * the people behind the plans, then a closing invitation. Copy comes from the CMS page; the
 * sections are laid out by their order (story, promises, people, partners).
 */
export async function AboutView({ doc, crumb }: { doc: ContentPage; crumb: string }) {
  const t = await getTranslations("about");
  const { lead, sections } = splitSections(doc.body_html);
  const [story, promise, people, ...rest] = sections;
  const cardsCols = (n: number) => (n % 3 === 0 ? "lg:grid-cols-3" : n % 4 === 0 ? "lg:grid-cols-4" : "lg:grid-cols-3");
  const promiseCards = promise ? listCards(promise.html) : [];
  const roles = [
    { title: t("roles.planning.title"), text: t("roles.planning.text") },
    { title: t("roles.care.title"), text: t("roles.care.text") },
    { title: t("roles.ground.title"), text: t("roles.ground.text") },
  ];
  return (
    <div className="container-page pb-16">
      <PageIntro crumbs={[{ label: crumb }]} title={doc.title} subtitle={doc.intro} />
      <div className="relative aspect-[16/9] overflow-hidden rounded-card bg-ink-100 md:aspect-[5/2]">
        <AppImage src="/images/aswan.webp" alt="" fill preload sizes="(min-width: 1248px) 1200px, 100vw" className="object-cover" />
      </div>
      {lead && <RichHtml html={lead} className="mt-8" />}

      {story && (
        <section id={story.id} aria-labelledby={`${story.id}-h`} className="mt-8 grid scroll-mt-32 gap-8 lg:mt-8 lg:grid-cols-2 lg:gap-12">
          <div>
            <span className="inline-flex h-8 items-center rounded-pill bg-primary-100 px-3 text-xs font-semibold text-primary-700">{t("tag")}</span>
            <h2 id={`${story.id}-h`} className="text-h3 mt-6 text-ink-900">{story.heading}</h2>
            <RichHtml html={story.html} className="mt-6" />
          </div>
          <div className="relative aspect-[6/5] overflow-hidden rounded-card bg-ink-100 lg:aspect-auto lg:min-h-[500px]">
            <AppImage src="/images/luxor.webp" alt="" fill sizes="(min-width: 1024px) 576px, 100vw" className="object-cover" />
          </div>
        </section>
      )}

      {promise && (
        <section id={promise.id} aria-labelledby={`${promise.id}-h`} className="mt-12 scroll-mt-32 lg:mt-8">
          <h2 id={`${promise.id}-h`} className="text-h3 text-ink-900">{promise.heading}</h2>
          {withoutLists(promise.html) && <RichHtml html={withoutLists(promise.html)} className="mt-4" />}
          {promiseCards.length > 0 && (
            <div className={cn("mt-8 grid gap-6 sm:grid-cols-2", cardsCols(promiseCards.length))}>
              {promiseCards.map((c, i) => <Card key={i} {...c} />)}
            </div>
          )}
        </section>
      )}

      {people && (
        <section id={people.id} aria-labelledby={`${people.id}-h`} className="mt-12 scroll-mt-32 lg:mt-8">
          <h2 id={`${people.id}-h`} className="text-h3 text-ink-900">{people.heading}</h2>
          <RichHtml html={people.html} className="mt-6" />
          <div className="relative mt-8 aspect-[16/9] overflow-hidden rounded-card bg-ink-100 md:aspect-[3/1]">
            <AppImage src="/images/cairo.webp" alt="" fill sizes="(min-width: 1248px) 1200px, 100vw" className="object-cover" />
          </div>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {roles.map((c) => <Card key={c.title} {...c} />)}
          </div>
        </section>
      )}

      {rest.map((s) => (
        <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`} className="mt-8 scroll-mt-32 rounded-card border border-ink-100 bg-white p-6">
          <h2 id={`${s.id}-h`} className="font-display text-xl font-semibold text-ink-900 lg:text-2xl">{s.heading}</h2>
          <RichHtml html={s.html} className="mt-3" />
          {s.id === "partners" && (
            <Link href="/become-a-partner" className={buttonClasses("partner", "lg", "mt-4 w-full sm:w-auto")}>{t("partnerCta")}</Link>
          )}
        </section>
      ))}

      <section aria-labelledby="about-cta-h" className="mt-8 grid gap-6 lg:grid-cols-[563fr_613fr]">
        <div className="relative aspect-[16/9] overflow-hidden rounded-card bg-ink-100 lg:aspect-auto lg:min-h-[320px]">
          <AppImage src="/images/nile-cruise.webp" alt="" fill sizes="(min-width: 1024px) 563px, 100vw" className="object-cover" />
        </div>
        <div className="self-start rounded-card border border-ink-100 bg-white p-6">
          <h2 id="about-cta-h" className="font-display text-xl font-semibold text-ink-900 lg:text-2xl">{t("ctaTitle")}</h2>
          <p className="mt-3 text-sm text-ink-700">{t("ctaText")}</p>
          <div className="mt-4 flex flex-col items-stretch gap-4 sm:items-start">
            <Link href="/packages" className={buttonClasses("cta", "lg", "w-full sm:w-auto")}>{t("ctaPackages")}</Link>
            <Link href="/contact" className={buttonClasses("outline", "lg", "w-full sm:w-auto")}>{t("ctaContact")}</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
