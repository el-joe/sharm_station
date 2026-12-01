"use client";

import { AppImage } from "@/components/ui/AppImage";
import { buttonClasses } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { ArrowRight, Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";

export type BlogIndexPost = { slug: string; title: string; excerpt: string; cover_image: string; tags: string[]; reading_minutes: number; published_at: string; date: string };

const PAGE = 6;

/** Travel journal (Figma "Blog index"): featured story beside its photo, tag filter, 3-column article cards, load more. */
export function BlogIndex({ posts }: { posts: BlogIndexPost[] }) {
  const t = useTranslations("blog");
  const [tag, setTag] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE);
  const [featured, ...rest] = posts;
  const tags = useMemo(() => [...new Set(rest.flatMap((p) => p.tags))], [rest]);
  const filtered = tag ? rest.filter((p) => p.tags.includes(tag)) : rest;
  const visible = filtered.slice(0, shown);
  if (!featured) return <p className="text-ink-700">{t("empty")}</p>;
  const chip = (active: boolean) =>
    cn(
      "inline-flex h-8 items-center gap-1 rounded-pill px-3 text-xs font-semibold whitespace-nowrap transition-colors",
      active ? "bg-primary-700 text-white" : "bg-primary-100 text-primary-700 hover:bg-primary-500 hover:text-white",
    );
  return (
    <>
      <article className="grid gap-6 lg:grid-cols-2 lg:gap-8">
        <div className="relative aspect-[4/3] overflow-hidden rounded-card bg-ink-100 lg:aspect-[584/420]">
          <AppImage src={featured.cover_image} alt="" fill preload sizes="(min-width: 1024px) 584px, 100vw" className="object-cover" />
        </div>
        <div className="flex flex-col items-stretch sm:items-start">
          <span className="inline-flex h-8 items-center rounded-pill bg-primary-100 px-3 text-xs font-semibold text-primary-700">
            {t("featured")} · {t("readTime", { count: featured.reading_minutes })}
          </span>
          <h2 className="text-h3 mt-6 text-ink-900">
            <Link href={`/blog/${featured.slug}`} className="hover:underline">{featured.title}</Link>
          </h2>
          <p className="mt-6 text-ink-700">{featured.excerpt}</p>
          <p className="mt-6 text-sm text-ink-700">
            {t("crumb")} · <time dateTime={featured.published_at}>{featured.date}</time>
          </p>
          <Link href={`/blog/${featured.slug}`} className={buttonClasses("cta", "lg", "mt-6 w-full sm:w-auto")} aria-label={`${t("readGuide")}: ${featured.title}`}>
            {t("readGuide")}
          </Link>
        </div>
      </article>

      {rest.length > 0 && (
        <>
          {tags.length > 0 && (
            <div role="group" aria-label={t("filterLabel")} className="no-scrollbar -mx-4 mt-8 flex gap-2 overflow-x-auto px-4">
              <button type="button" aria-pressed={tag === null} onClick={() => setTag(null)} className={chip(tag === null)}>
                {t("allStories")} {tag === null && <Check className="size-3.5" aria-hidden />}
              </button>
              {tags.map((x) => (
                <button key={x} type="button" aria-pressed={tag === x} onClick={() => { setTag(tag === x ? null : x); setShown(PAGE); }} className={chip(tag === x)}>
                  {x} {tag === x && <Check className="size-3.5" aria-hidden />}
                </button>
              ))}
            </div>
          )}
          <ul className="mt-8 grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((p) => (
              <li key={p.slug}>
                <article className="group relative flex h-full flex-col">
                  <div className="relative aspect-[8/5] overflow-hidden rounded-card bg-ink-100">
                    <AppImage src={p.cover_image} alt="" fill sizes="(min-width: 1024px) 384px, (min-width: 640px) 50vw, 100vw" className="object-cover transition-transform duration-500 group-hover:scale-105" />
                  </div>
                  <p className="mt-4 text-xs text-ink-700">
                    {p.tags[0] ? `${p.tags[0]} · ` : ""}{t("readTime", { count: p.reading_minutes })}
                  </p>
                  <h2 className="mt-3 font-display text-2xl font-semibold text-ink-900">
                    <Link href={`/blog/${p.slug}`} className="after:absolute after:inset-0 after:rounded-card">{p.title}</Link>
                  </h2>
                  <p className="mt-3 text-sm text-ink-700">{p.excerpt}</p>
                  <span className="mt-auto inline-flex h-[52px] items-center gap-1 self-start px-4 pt-2 text-sm font-semibold text-primary-700" aria-hidden>
                    {t("readMore")} <ArrowRight className="size-4 rtl:rotate-180" />
                  </span>
                </article>
              </li>
            ))}
          </ul>
          {filtered.length > shown && (
            <button type="button" onClick={() => setShown((n) => n + PAGE)} className={buttonClasses("outline", "lg", "mt-8 w-full sm:w-auto")}>
              {t("loadMore")}
            </button>
          )}
        </>
      )}
    </>
  );
}
