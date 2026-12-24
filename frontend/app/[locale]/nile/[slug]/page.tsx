import { TripDetailSkeleton, TripDetailView } from "@/components/trips/TripDetailView";
import { getNationality } from "@/lib/api/nationality-server";
import { getCatalogueKeys, getTrip, localizedPaths, notFoundOrMoved, redirectToOwnSlug } from "@/lib/api/server";
import type { Locale } from "@/lib/api/types";
import { pageMetadata } from "@/lib/seo";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

export async function generateStaticParams() {
  const keys = await getCatalogueKeys();
  return keys.nile.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/[locale]/nile/[slug]">): Promise<Metadata> {
  const { locale, slug } = await params;
  const trip = await getTrip(slug, locale as Locale);
  if (!trip) return {};
  return pageMetadata({
    locale,
    path: `/nile/${slug}`,
    paths: localizedPaths("nile", trip.slugs),
    title: trip.seo?.title ?? trip.title,
    description: trip.seo?.description ?? trip.summary,
    image: trip.image.url,
  });
}

export default function Page({ params }: PageProps<"/[locale]/nile/[slug]">) {
  return (
    <Suspense fallback={<TripDetailSkeleton />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/[locale]/nile/[slug]">["params"] }) {
  const { locale, slug } = await params;
  const nationality = await getNationality();
  const trip = await getTrip(slug, locale as Locale, nationality);
  if (!trip) return notFoundOrMoved("nile", slug, locale as Locale);
  redirectToOwnSlug("nile", slug, trip.slug, locale as Locale);
  if (!(trip.type === "nile")) notFound();
  return <TripDetailView trip={trip} locale={locale as Locale} nationality={nationality} />;
}
