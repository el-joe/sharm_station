import { ContactForm } from "@/components/content/ContactForm";
import { MapEmbed } from "@/components/map/MapEmbed";
import { hasCoords } from "@/components/map/types";
import { buttonClasses } from "@/components/ui/Button";
import { PageIntro } from "@/components/ui/PageIntro";
import { getMeta } from "@/lib/api/server";
import type { Locale } from "@/lib/api/types";
import { pageMetadata } from "@/lib/seo";
import { CONTACT_EMAIL, PHONE_DISPLAY, WHATSAPP_NUMBER } from "@/lib/site";
import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { locale as rootLocale } from "next/root-params";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await rootLocale();
  const t = await getTranslations("contact");
  return pageMetadata({ locale, path: "/contact", title: t("metaTitle"), description: t("subtitle") });
}

const DEFAULT_ADDRESS = "Naama Bay, Sharm El Sheikh, Egypt";
/** Naama Bay office, used when GET /meta has no coordinates. */
const DEFAULT_OFFICE: [number, number] = [27.9158, 34.33];

export default async function Page() {
  const locale = (await rootLocale()) as Locale;
  const [t, meta] = await Promise.all([getTranslations("contact"), getMeta(locale)]);
  // Contact details come from GET /meta `contact` (then settings), with the site constants as fallback.
  const c = meta.contact;
  const email = c?.email || meta.settings.email || CONTACT_EMAIL;
  const phone = c?.phone || meta.settings.phone || PHONE_DISPLAY;
  const whatsappDisplay = c?.whatsapp || meta.settings.whatsapp || `+${WHATSAPP_NUMBER}`;
  const ADDRESS = c?.address || DEFAULT_ADDRESS;
  const office: [number, number] = c && hasCoords(c.lat, c.lng) ? [c.lat!, c.lng!] : DEFAULT_OFFICE;
  const whatsappDigits = whatsappDisplay.replace(/\D/g, "") || WHATSAPP_NUMBER;
  const whatsappHref = `https://wa.me/${whatsappDigits}`;
  const rows = [
    { label: t("phoneWhatsapp"), value: whatsappDisplay === phone ? phone : `${phone} · ${whatsappDisplay}` },
    { label: t("emailUs"), value: email },
    { label: t("address"), value: ADDRESS },
    { label: t("hoursLabel"), value: t("hoursText") },
  ];
  return (
    <div className="container-page pb-16">
      <PageIntro crumbs={[{ label: t("crumb") }]} title={t("title")} subtitle={t("subtitle")} />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,712fr)_minmax(0,440fr)] lg:gap-12">
        <div>
          <section className="rounded-card border border-ink-300 bg-white p-5 md:p-6" aria-labelledby="form-h">
            <h2 id="form-h" className="mb-4 font-display text-2xl font-semibold text-ink-900 lg:text-[28px] lg:leading-9">{t("formTitle")}</h2>
            <ContactForm email={email} whatsapp={whatsappDisplay} />
          </section>
          <p className="mt-6 text-sm text-ink-700">{t("urgentNote")}</p>
        </div>
        <aside>
          <section className="rounded-card border border-ink-300 bg-white p-6" aria-labelledby="direct-h">
            <h2 id="direct-h" className="font-display text-2xl font-semibold text-ink-900 lg:text-[28px] lg:leading-9">{t("directTitle")}</h2>
            <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className={buttonClasses("cta", "lg", "mt-4 w-full")}>
              <MessageCircle className="size-5" aria-hidden /> {t("whatsapp")}
            </a>
            <dl className="mt-4 flex flex-col gap-4 text-sm">
              {rows.map((r) => (
                <div key={r.label} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4">
                  <dt className="text-ink-700">{r.label}</dt>
                  <dd className="text-end text-ink-900 [overflow-wrap:anywhere]">{r.value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-sm text-ink-700">{t("responseText")}</p>
            <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className={buttonClasses("outline", "lg", "mt-4 w-full")}>
              <Phone className="size-5" aria-hidden /> {t("call")}
            </a>
            <a href={`mailto:${email}`} className={buttonClasses("outline", "lg", "mt-4 w-full")}>
              <Mail className="size-5" aria-hidden /> {t("emailUs")}
            </a>
          </section>
        </aside>
      </div>
      <section className="mt-8" aria-labelledby="find-h">
        <h2 id="find-h" className="text-h3 mb-8 text-ink-900">{t("findUs")}</h2>
        <MapEmbed lat={office[0]} lng={office[1]} name="Sharm Station Viaggi" label={t("mapLabel")} mapClassName="h-[320px] md:h-[420px]">
          <p className="flex items-center gap-2 font-semibold text-ink-900"><MapPin className="size-5 shrink-0 text-cta-600" aria-hidden />{ADDRESS}</p>
        </MapEmbed>
      </section>
    </div>
  );
}
