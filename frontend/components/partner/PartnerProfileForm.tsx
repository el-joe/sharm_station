"use client";

import { Badge } from "@/components/ui/Badge";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Switch } from "@/components/ui/Switch";
import { Link } from "@/i18n/navigation";
import { Field, Input } from "@/components/ui/Field";
import { api, ApiError } from "@/lib/api/client";
import type { Locale, PartnerProfile } from "@/lib/api/types";
import { useAuth } from "@/lib/auth";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Info } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { usePartnerQuery } from "./usePartnerQuery";
import { NationalityCombobox } from "@/components/nationality/NationalityCombobox";
import { useNationality } from "@/lib/nationality";
import { PartnerPageHeader, useCommissionSource } from "./shared";

/** /partner/profile (Figma 256:35977): GET/PATCH /partner/profile; commissions per type are read-only (set by the admin). */
export function PartnerProfileForm() {
  const t = useTranslations("partnerPanel.profile");
  const tv = useTranslations("validation");
  const locale = useLocale() as Locale;
  const { user, signOut } = useAuth();
  const query = usePartnerQuery(["profile"], api.partnerProfile);
  const remote = query.data ?? null;
  const { data: nationalities } = useNationality();
  const source = useCommissionSource();
  const ts = useTranslations("partnerPanel.services");
  const tc = useTranslations("partnerPanel.commission");
  const [notice, setNotice] = useState<{ tone: "success" | "info" | "error"; text: string } | null>(null);

  const schema = useMemo(
    () =>
      z.object({
        company: z.string().trim().min(2, tv("min", { count: 2 })),
        tax_number: z.string().trim(),
        website: z.string().trim().regex(/^$|^https?:\/\/\S+\.\S+/, tv("url")),
        country: z.string().trim().regex(/^$|^[A-Za-z]{2}$/, tv("required")),
        contact_name: z.string().trim().min(2, tv("min", { count: 2 })),
        email: z.email(tv("email")),
        phone: z.string().trim().regex(/^$|^\+?[0-9 ()-]{6,20}$/, tv("phone")),
        notify_bookings: z.boolean(),
        notify_statements: z.boolean(),
      }),
    [tv],
  );
  type Values = z.infer<typeof schema>;
  const values: Values = {
    company: remote?.company ?? user?.partner?.company ?? "",
    tax_number: remote?.tax_number ?? "",
    website: remote?.website ?? "",
    country: remote?.country ?? "",
    contact_name: remote?.contact_name ?? user?.name ?? "",
    email: remote?.email ?? user?.email ?? "",
    phone: remote?.phone ?? user?.phone ?? "",
    notify_bookings: remote?.notify_bookings ?? true,
    notify_statements: remote?.notify_statements ?? true,
  };
  const form = useForm<Values>({ resolver: zodResolver(schema), mode: "onTouched", values, resetOptions: { keepDirtyValues: true } });
  const e = form.formState.errors;
  const countryValue = useWatch({ control: form.control, name: "country" });
  const status: PartnerProfile["status"] = remote?.status ?? user?.partner?.status ?? "pending";

  const onSubmit = form.handleSubmit(async (v) => {
    setNotice(null);
    try {
      await api.updatePartnerProfile(
        {
          contact_name: v.contact_name,
          tax_number: v.tax_number || null,
          website: v.website || null,
          country: v.country ? v.country.toUpperCase() : null,
          phone: v.phone || null,
          notify_bookings: v.notify_bookings,
          notify_statements: v.notify_statements,
        },
        { locale },
      );
      void query.refetch();
      setNotice({ tone: "success", text: t("saved") });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return void signOut();
      if (err instanceof ApiError && err.isValidation) {
        for (const [k, msgs] of Object.entries(err.errors)) if (k in v) form.setError(k as keyof Values, { message: msgs[0] });
      } else setNotice({ tone: "error", text: String(err instanceof Error ? err.message : err) });
    }
  });

  const text = (name: keyof Values, label: string, opts: { type?: string; autoComplete?: string; required?: boolean; className?: string } = {}) => (
    <Field label={label} htmlFor={`pp-${name}`} error={e[name]?.message} required={opts.required} className={opts.className}>
      <Input id={`pp-${name}`} type={opts.type ?? "text"} autoComplete={opts.autoComplete} invalid={Boolean(e[name])} {...form.register(name)} />
    </Field>
  );

  const card = "rounded-card border border-ink-100 bg-white p-5 md:p-6";
  return (
    <div className="flex flex-col gap-6">
      <PartnerPageHeader
        crumbs={[{ label: t("crumb") }]}
        title={t("title")}
        subtitle={t("subtitle")}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <p className="flex items-center gap-2 text-sm text-ink-700">
              {t("statusLabel")}
              <Badge tone={status === "active" ? "success" : status === "pending" ? "partner" : "warning"}>{t(`status.${status}`)}</Badge>
            </p>
            <Button type="submit" form="partner-profile-form" size="md" loading={form.formState.isSubmitting}>
              {t("save")}
            </Button>
          </div>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <form id="partner-profile-form" onSubmit={onSubmit} noValidate className="flex min-w-0 flex-col gap-6">
          <section className={card} aria-labelledby="pp-company-title">
            <h2 id="pp-company-title" className="text-h4 text-ink-900">{t("companyTitle")}</h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label={t("company")} htmlFor="pp-company" hint={t("companyHint")}>
                <Input id="pp-company" value={values.company} readOnly aria-readonly aria-describedby="pp-company-hint" />
              </Field>
              {text("tax_number", t("taxNumber"))}
              {text("contact_name", t("contactName"), { autoComplete: "name", required: true })}
              <Field label={t("email")} htmlFor="pp-email">
                <Input id="pp-email" type="email" value={values.email} readOnly aria-readonly />
              </Field>
              {text("phone", t("phone"), { type: "tel", autoComplete: "tel" })}
              <div className="flex flex-col gap-1">
                <NationalityCombobox
                  id="pp-country"
                  label={t("country")}
                  countries={nationalities?.countries ?? []}
                  value={countryValue || null}
                  onChange={(c) => form.setValue("country", c ?? "", { shouldDirty: true, shouldValidate: true })}
                  invalid={Boolean(e.country)}
                />
                {e.country && <p className="text-sm text-error" role="alert">{e.country.message}</p>}
              </div>
              {text("website", t("website"), { type: "url", autoComplete: "url", className: "sm:col-span-2" })}
            </div>
          </section>
          <fieldset className={card}>
            <legend className="sr-only">{t("notificationsTitle")}</legend>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-h4 text-ink-900" aria-hidden>{t("notificationsTitle")}</h2>
              <Link href="/account/profile" className={buttonClasses("outline", "md")}>{t("changePassword")}</Link>
            </div>
            <div className="mt-4 flex flex-col gap-3">
              {(["notify_bookings", "notify_statements"] as const).map((name) => (
                <Controller
                  key={name}
                  control={form.control}
                  name={name}
                  render={({ field }) => (
                    <div className="flex items-center justify-between gap-4">
                      <span id={`pp-${name}-label`} className="text-ink-700">{t(name === "notify_bookings" ? "notifyBookings" : "notifyStatements")}</span>
                      <Switch checked={Boolean(field.value)} onChange={field.onChange} label={t(name === "notify_bookings" ? "notifyBookings" : "notifyStatements")} />
                    </div>
                  )}
                />
              ))}
            </div>
          </fieldset>
          {notice && (
            <p className={`flex items-start gap-2 rounded-image p-3 text-sm ${notice.tone === "success" ? "bg-success-100" : notice.tone === "info" ? "bg-partner-100 text-partner-600" : "bg-error-100 text-error"}`} role={notice.tone === "error" ? "alert" : "status"}>
              {notice.tone === "success" ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden /> : <Info className="mt-0.5 size-4 shrink-0" aria-hidden />}
              {notice.text}
            </p>
          )}
        </form>
        <section className={`${card} self-start`} aria-labelledby="pp-commission-title">
          <h2 id="pp-commission-title" className="text-h4 text-ink-900">{t("commissionsTitle")}</h2>
          <p className="mt-1 text-sm text-ink-500">{t("commissionsText")}</p>
          {remote?.commissions?.length ? (
            <ul className="mt-2 divide-y divide-ink-100">
              {remote.commissions.map((c) => (
                <li key={c.category} className="flex items-center justify-between gap-3 py-3">
                  <span>
                    <span className="block text-ink-900">{ts(c.category)}</span>
                    <span className={`mt-1 inline-flex h-6 items-center rounded-pill px-2.5 text-xs font-semibold ${c.source === "partner_override" ? "bg-partner-100 text-partner-600" : "bg-ink-100 text-ink-700"}`}>
                      {source(c.source)}
                      {c.override_percent != null && c.standard_percent !== c.percent ? ` · ${t("standardWas", { percent: c.standard_percent })}` : ""}
                    </span>
                  </span>
                  <span className="text-xl font-semibold text-partner-600">{c.percent}%</span>
                </li>
              ))}
              <li className="flex items-center justify-between gap-3 py-3">
                <span>
                  <span className="block text-ink-900">{ts("accommodation")}</span>
                  <span className="mt-1 inline-flex h-6 items-center rounded-pill bg-ink-100 px-2.5 text-xs font-semibold text-ink-700">{tc("none")}</span>
                </span>
                <span className="text-xl font-semibold text-ink-500" aria-hidden>–</span>
              </li>
            </ul>
          ) : (
            <div className="mt-4 h-24 animate-pulse rounded-image bg-ink-100" aria-hidden />
          )}
          {remote && (
            <div className="mt-2 border-t border-ink-100 pt-4">
              <h3 className="font-semibold text-ink-900">{t("termsTitle")}</h3>
              <p className="mt-1 text-sm text-ink-700">{remote.balance_due_days != null ? t("termsDays", { count: remote.balance_due_days }) : t("termsGeneral")}</p>
            </div>
          )}
          <p className="mt-2 flex items-start gap-2 rounded-image bg-sand-50 p-3 text-sm text-ink-700">
            <Info className="mt-0.5 size-4 shrink-0 text-info" aria-hidden /> {t("ratesNote")}
          </p>
        </section>
      </div>
    </div>
  );
}
