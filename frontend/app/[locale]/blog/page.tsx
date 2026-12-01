import { BlogIndex } from "@/components/content/BlogIndex";
import { PageIntro } from "@/components/ui/PageIntro";
import { getBlogPosts } from "@/lib/api/content";
import type { Locale } from "@/lib/api/types";
import { pageMetadata } from "@/lib/seo";
import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { locale as rootLocale } from "next/root-params";

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await rootLocale()) as Locale;
  const [t, posts] = await Promise.all([getTranslations("blog"), getBlogPosts(locale)]);
  return pageMetadata({ locale, path: "/blog", title: t("metaTitle"), description: t("subtitle"), image: posts[0]?.cover_image });
}

export default async function Page() {
  const locale = (await rootLocale()) as Locale;
  const [t, format, posts] = await Promise.all([getTranslations("blog"), getFormatter(), getBlogPosts(locale)]);
  const items = posts.map((p) => ({
    slug: p.slug, title: p.title, excerpt: p.excerpt, cover_image: p.cover_image, tags: p.tags, reading_minutes: p.reading_minutes, published_at: p.published_at,
    date: format.dateTime(new Date(p.published_at), { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }),
  }));
  return (
    <div className="container-page pb-16">
      <PageIntro crumbs={[{ label: t("crumb") }]} title={t("title")} subtitle={t("subtitle")} />
      <BlogIndex posts={items} />
    </div>
  );
}
