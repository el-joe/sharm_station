"use client";

import { buttonClasses } from "@/components/ui/Button";
import { Field, Select } from "@/components/ui/Field";
import { Link, useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";

/** 404 "Where would you like to go?" row: pick a destination, then search it, or go back home. */
export function NotFoundSearch({ destinations }: { destinations: { slug: string; name: string }[] }) {
  const t = useTranslations("notFound");
  const router = useRouter();
  const [slug, setSlug] = useState("");
  return (
    <form
      className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto_auto] md:items-end md:gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        router.push(slug ? `/destinations/${slug}` : "/destinations");
      }}
    >
      <Field label={t("searchLabel")} htmlFor="nf-destination">
        <Select id="nf-destination" value={slug} onChange={(e) => setSlug(e.target.value)}>
          <option value="">{t("searchPlaceholder")}</option>
          {destinations.map((d) => (
            <option key={d.slug} value={d.slug}>{d.name}</option>
          ))}
        </Select>
      </Field>
      <button type="submit" className={buttonClasses("cta", "lg")}>{t("search")}</button>
      <Link href="/" className={buttonClasses("outline", "lg")}>{t("home")}</Link>
    </form>
  );
}
