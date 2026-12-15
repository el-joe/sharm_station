import { ReviewInvite } from "@/components/reviews/ReviewInvite";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

export async function generateMetadata({ params }: PageProps<"/[locale]/review/[reference]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "reviewInvite" });
  return { title: t("metaTitle"), robots: { index: false, follow: false } };
}

/** Review page of a booking, opened by its customers from the QR code their agency shows them (?code=). */
export default function ReviewPage({ params }: PageProps<"/[locale]/review/[reference]">) {
  return (
    <div className="bg-sand-50 px-4 py-6 lg:py-12">
      <Suspense fallback={<div className="mx-auto h-[560px] max-w-xl animate-pulse rounded-card bg-ink-100" aria-hidden />}>
        <ReviewInvite params={params} />
      </Suspense>
    </div>
  );
}
