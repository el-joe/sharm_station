"use client";

import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/Switch";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { saveConsent, useConsent } from "@/lib/consent";

/**
 * Cookie consent (Figma Global/Cookie: desktop bar 54:16134, mobile bottom sheet 55:1300).
 * "Settings" reveals the categories: essential (always on) and analytics + Google Maps.
 */
export function CookieBanner() {
  const t = useTranslations("cookies");
  // Server snapshot "pending" keeps the banner out of the prerendered HTML.
  const consent = useConsent();
  const [settings, setSettings] = useState(false);
  const [optional, setOptional] = useState(false);

  if (consent !== null) return null;

  return (
    <div
      role="region"
      aria-label={t("ariaLabel")}
      className="fixed inset-x-0 bottom-0 z-50 rounded-t-card border border-ink-100 bg-white px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-raised md:inset-x-6 md:bottom-6 md:mx-auto md:max-w-[1200px] md:rounded-card md:px-6 md:py-6"
    >
      <span className="mx-auto mb-2 block h-1 w-9 rounded-full bg-ink-300 md:hidden" aria-hidden />
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between md:gap-8">
        <div className="max-w-[690px]">
          <h2 className="text-xl font-semibold text-ink-900">{t("title")}</h2>
          <p className="mt-2 text-sm text-ink-700">{t("text")}</p>
          <Link href="/cookie-policy" className="mt-2 inline-block text-sm text-ink-900 underline hover:text-primary-700">
            {t("policy")}
          </Link>
        </div>
        {!settings && (
          <div className="flex flex-col gap-2 md:shrink-0 md:flex-row md:items-center md:gap-3">
            <Button variant="outline" size="sm" className="h-11 md:px-4 md:text-base" onClick={() => saveConsent("essential")}>
              {t("essential")}
            </Button>
            <Button variant="ghost" size="sm" className="h-11 md:px-4 md:text-base" onClick={() => setSettings(true)}>
              {t("settings")}
            </Button>
            <Button variant="cta" size="sm" className="h-11 md:px-4 md:text-base" onClick={() => saveConsent("all")}>
              {t("acceptAll")}
            </Button>
          </div>
        )}
      </div>
      {settings && (
        <div className="mt-4 border-t border-ink-100 pt-4">
          <ul className="flex flex-col gap-3 md:flex-row md:gap-8">
            <li className="flex items-start justify-between gap-4 md:flex-1">
              <span>
                <span className="block font-semibold text-ink-900">{t("essentialTitle")}</span>
                <span className="block text-sm text-ink-700">{t("essentialText")}</span>
              </span>
              <span className="shrink-0 text-sm font-medium text-ink-500">{t("alwaysOn")}</span>
            </li>
            <li className="flex items-start justify-between gap-4 md:flex-1">
              <span>
                <span className="block font-semibold text-ink-900">{t("optionalTitle")}</span>
                <span className="block text-sm text-ink-700">{t("optionalText")}</span>
              </span>
              <Switch checked={optional} onChange={setOptional} label={t("optionalTitle")} />
            </li>
          </ul>
          <div className="mt-4 flex flex-col gap-2 md:flex-row md:justify-end md:gap-3">
            <Button variant="outline" size="sm" className="h-11 md:px-4 md:text-base" onClick={() => saveConsent("essential")}>
              {t("essential")}
            </Button>
            <Button variant="cta" size="sm" className="h-11 md:px-4 md:text-base" onClick={() => saveConsent(optional ? "all" : "essential")}>
              {t("save")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
