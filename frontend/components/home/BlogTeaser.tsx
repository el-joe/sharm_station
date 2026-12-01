import { AppImage } from "@/components/ui/AppImage";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { Link } from "@/i18n/navigation";
import type { BlogPost } from "@/lib/api/content";
import { getFormatter, getTranslations } from "next-intl/server";

/** Figma Home/Blog (65:4370; mobile carousel 67:2986): the three latest journal posts. */
export async function BlogTeaser({ posts }: { posts: BlogPost[] }) {
  if (!posts.length) return null;
  const [t, tb, format] = await Promise.all([getTranslations("home.blog"), getTranslations("blog"), getFormatter()]);
  return (
    <section className="section-y bg-sand-50" aria-labelledby="blog-title">
      <div className="container-page">
        <div id="blog-title">
          <SectionHeader title={t("title")} subtitle={t("subtitle")} link={{ href: "/blog", label: t("all") }} />
        </div>
        <ul className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0 md:pb-0">
          {posts.slice(0, 3).map((p) => (
            <li key={p.slug} className="w-[280px] shrink-0 snap-start md:w-auto">
              <article className="group relative flex h-full flex-col overflow-hidden rounded-card bg-white shadow-card transition-shadow hover:shadow-raised">
                <div className="relative aspect-[384/240] overflow-hidden bg-ink-100">
                  <AppImage src={p.cover_image} alt="" fill sizes="(min-width: 768px) 384px, 280px" className="object-cover transition-transform duration-500 group-hover:scale-105" />
                </div>
                <div className="flex flex-1 flex-col gap-2 px-6 pt-6 pb-8">
                  {p.tags[0] && <p className="text-xs font-medium uppercase text-primary-700">{p.tags[0]}</p>}
                  <h3 className="text-xl font-semibold leading-snug text-ink-900">
                    <Link href={`/blog/${p.slug}`} className="after:absolute after:inset-0 after:rounded-card">
                      {p.title}
                    </Link>
                  </h3>
                  <p className="text-sm text-ink-500">
                    <time dateTime={p.published_at}>{format.dateTime(new Date(p.published_at), { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}</time> · {tb("readTime", { count: p.reading_minutes })}
                  </p>
                </div>
              </article>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
