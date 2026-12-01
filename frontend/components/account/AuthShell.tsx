import { AppImage } from "@/components/ui/AppImage";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { cn } from "@/lib/utils";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

/**
 * Page frame of the sign-in and recovery pages (Figma "Sign in and recovery", 125:52436): breadcrumb, display title
 * and introduction, then either a photo + story column next to the form panel (sign in / sign up) or the panel alone
 * (password recovery). `below` sits under the panel.
 */
export async function AuthShell({
  crumb,
  crumbs = [],
  title,
  intro,
  panelTitle,
  photo,
  children,
  below,
}: {
  crumb: string;
  /** Crumbs between Home and the current page. */
  crumbs?: { label: string; href?: string }[];
  title: string;
  intro?: string;
  panelTitle: string;
  photo?: { src: string; title: string; text: string };
  children: ReactNode;
  below?: ReactNode;
}) {
  const tc = await getTranslations("common");
  const panel = (
    <div className={cn("flex flex-col gap-6", !photo && "max-w-[520px]")}>
      <section aria-labelledby="auth-panel-title" className="rounded-card border border-ink-300 bg-white p-5 md:p-6">
        <h2 id="auth-panel-title" className="mb-4 font-display text-[28px] font-semibold leading-9 text-ink-900">{panelTitle}</h2>
        {children}
      </section>
      {below}
    </div>
  );
  return (
    <div className="container-page pb-16 pt-8 lg:pb-20 lg:pt-12">
      <Breadcrumbs className="text-sm text-ink-700" label={tc("breadcrumbs")} items={[{ label: tc("home"), href: "/" }, ...crumbs, { label: crumb }]} />
      <h1 className="text-h1 mt-6 text-ink-900 lg:mt-8">{title}</h1>
      {intro && <p className="mt-3 text-ink-700 lg:text-lg">{intro}</p>}
      {photo ? (
        <div className="mt-8 grid gap-8 lg:grid-cols-2 lg:gap-12">
          <div className="order-2 lg:order-1">
            <div className="relative aspect-[576/580] overflow-hidden rounded-card bg-ink-100 max-lg:hidden">
              <AppImage src={photo.src} alt="" fill sizes="(min-width: 1024px) 576px, 100vw" className="object-cover" />
            </div>
            <h2 className="mt-6 font-display text-[28px] font-semibold leading-9 text-ink-900">{photo.title}</h2>
            <p className="mt-4 text-ink-700">{photo.text}</p>
          </div>
          <div className="order-1 lg:order-2">{panel}</div>
        </div>
      ) : (
        <div className="mt-8">{panel}</div>
      )}
    </div>
  );
}
