"use client";

import { Button } from "@/components/ui/Button";
import { useRouter } from "@/i18n/navigation";
import { api, ApiError } from "@/lib/api/client";
import type { Locale } from "@/lib/api/types";
import { safeReturnTo, useAuth } from "@/lib/auth";
import { useLocationSearch } from "@/lib/hooks";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

type GoogleId = {
  initialize: (o: { client_id: string; callback: (r: { credential: string }) => void }) => void;
  renderButton: (el: HTMLElement, o: Record<string, unknown>) => void;
};
type AppleAuth = {
  init: (o: { clientId: string; scope: string; redirectURI: string; usePopup: boolean }) => void;
  signIn: () => Promise<{ authorization: { id_token: string }; user?: { name?: { firstName?: string; lastName?: string } } }>;
};
declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
    AppleID?: { auth: AppleAuth };
  }
}

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const found = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
    if (found?.dataset.loaded) return resolve();
    const el = found ?? Object.assign(document.createElement("script"), { src, async: true });
    el.addEventListener("load", () => ((el.dataset.loaded = "1"), resolve()));
    el.addEventListener("error", () => reject(new Error(src)));
    if (!found) document.head.appendChild(el);
  });
}

/** "Continue with Google / Apple" (client IDs from admin Settings via GET /meta; empty = hidden). */
export function SocialSignIn({ googleClientId, appleClientId }: { googleClientId: string; appleClientId: string }) {
  const t = useTranslations("auth");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const { signIn } = useAuth();
  const returnTo = safeReturnTo(new URLSearchParams(useLocationSearch()).get("returnTo"));
  const googleRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function finish(provider: "google" | "apple", token: string, name?: string) {
    setError(null);
    setBusy(true);
    try {
      const user = await api.socialLogin(provider, { token, name }, { locale });
      signIn(user);
      router.push(returnTo ?? (user.role === "partner" || user.partner ? "/partner" : "/account/bookings"));
    } catch (err) {
      setError(err instanceof ApiError && err.isValidation ? Object.values(err.errors).flat()[0] ?? t("socialError") : t("socialError"));
      setBusy(false);
    }
  }
  // The Google callback is registered once; keep it pointing at the latest render.
  const finishRef = useRef(finish);
  useEffect(() => {
    finishRef.current = finish;
  });

  useEffect(() => {
    if (!googleClientId) return;
    loadScript("https://accounts.google.com/gsi/client")
      .then(() => {
        const id = window.google?.accounts.id;
        if (!id || !googleRef.current) return;
        id.initialize({ client_id: googleClientId, callback: (r) => void finishRef.current("google", r.credential) });
        id.renderButton(googleRef.current, { theme: "outline", size: "large", shape: "pill", text: "continue_with", width: googleRef.current.offsetWidth || 320, locale });
      })
      .catch(() => setError(t("socialError")));
  }, [googleClientId, locale, t]);

  useEffect(() => {
    if (!appleClientId) return;
    const lang = locale === "it" ? "it_IT" : "en_US";
    loadScript(`https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/${lang}/appleid.auth.js`)
      .then(() => window.AppleID?.auth.init({ clientId: appleClientId, scope: "name email", redirectURI: `${window.location.origin}/${locale}/sign-in`, usePopup: true }))
      .catch(() => setError(t("socialError")));
  }, [appleClientId, locale, t]);

  async function apple() {
    try {
      const r = await window.AppleID!.auth.signIn();
      const name = [r.user?.name?.firstName, r.user?.name?.lastName].filter(Boolean).join(" ");
      await finish("apple", r.authorization.id_token, name || undefined);
    } catch (err) {
      // Closing the popup is not an error.
      if ((err as { error?: string })?.error !== "popup_closed_by_user") setError(t("socialError"));
    }
  }

  if (!googleClientId && !appleClientId) return null;
  return (
    <div className="flex flex-col gap-3" aria-busy={busy || undefined}>
      {googleClientId && <div ref={googleRef} className="flex min-h-11 w-full justify-center" />}
      {appleClientId && (
        <Button
          variant="outline"
          size="lg"
          className="w-full border-black bg-black text-white hover:bg-ink-900"
          disabled={busy}
          onClick={apple}
          icon={
            <svg viewBox="0 0 384 512" className="size-5" fill="currentColor" aria-hidden focusable="false">
              <path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z" />
            </svg>
          }
        >
          {t("continueApple")}
        </Button>
      )}
      {error && <p className="rounded-image bg-error-100 p-3 text-sm text-error" role="alert">{error}</p>}
      <p className="flex items-center gap-3 text-sm text-ink-700 before:h-px before:flex-1 before:bg-ink-300 after:h-px after:flex-1 after:bg-ink-300">{t("orEmail")}</p>
    </div>
  );
}
