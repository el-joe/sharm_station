import { Link } from "@/i18n/navigation";
import { getDestination } from "@/lib/api/server";
import type { Locale } from "@/lib/api/types";
import { pageMetadata } from "@/lib/seo";
import { ArrowLeft, Download, ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
  const { locale, slug } = await params;
  const d = await getDestination(slug, locale as Locale);
  if (!d?.catalog_url) return {};
  const t = await getTranslations({ locale, namespace: "catalog" });
  return pageMetadata({ locale, path: `/destinations/${slug}/catalog`, title: t("title", { name: d.name }), description: d.description || d.name, image: d.image });
}

/** The destination's PDF catalogue shown inside the site (with open / download for browsers that cannot embed PDFs). */
export default function Page({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  return (
    <Suspense fallback={<div className="container-page h-[70vh] animate-pulse rounded-card bg-ink-100" aria-hidden />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  const d = await getDestination(slug, locale as Locale);
  if (!d?.catalog_url) notFound();
  const t = await getTranslations({ locale, namespace: "catalog" });
  const title = t("title", { name: d.name });

  return (
    <div className="container-page flex flex-col gap-5 py-8 md:py-12">
      <Link href={`/destinations/${slug}`} className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-primary-700 hover:underline">
        <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden /> {t("back", { name: d.name })}
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-h2 text-ink-900">{title}</h1>
        <div className="flex flex-wrap gap-2">
          <a href={d.catalog_url} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-2 rounded-control border border-ink-300 bg-white px-4 text-sm font-semibold text-ink-900 hover:bg-sand-50">
            <ExternalLink className="size-4" aria-hidden /> {t("open")}
          </a>
          <a href={d.catalog_url} download className="inline-flex h-11 items-center gap-2 rounded-control bg-cta-600 px-4 text-sm font-semibold text-white hover:bg-cta-700">
            <Download className="size-4" aria-hidden /> {t("download")}
          </a>
        </div>
      </div>
      <object data={`${d.catalog_url}#view=FitH`} type="application/pdf" aria-label={title} className="h-[78vh] min-h-[480px] w-full rounded-card border border-ink-100 bg-white shadow-card">
        <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center text-ink-700">
          <p>{t("fallback")}</p>
          <a href={d.catalog_url} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-2 rounded-control bg-cta-600 px-4 text-sm font-semibold text-white">
            <ExternalLink className="size-4" aria-hidden /> {t("open")}
          </a>
        </div>
      </object>
    </div>
  );
}
