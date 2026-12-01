"use client";

import { RichHtml } from "@/components/content/RichHtml";
import { Field, Input } from "@/components/ui/Field";
import { ChevronDown, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";

export type FaqBrowserCategory = { id: string; category: string; items: { question: string; answer_html: string; text: string }[] };

/** FAQ page (Figma "FAQ"): search help field, category tags, one bordered question card per answer. */
export function FaqBrowser({ categories }: { categories: FaqBrowserCategory[] }) {
  const t = useTranslations("faqPage");
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const visible = useMemo(
    () => (q ? categories.map((c) => ({ ...c, items: c.items.filter((i) => `${i.question} ${i.text}`.toLowerCase().includes(q)) })).filter((c) => c.items.length > 0) : categories),
    [categories, q],
  );
  return (
    <>
      <Field label={t("searchLabel")} htmlFor="faq-search">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-500" aria-hidden />
          <Input id="faq-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("searchPlaceholder")} className="pl-11" autoComplete="off" />
        </div>
      </Field>
      <nav aria-label={t("categoriesLabel")} className="no-scrollbar -mx-4 mt-8 overflow-x-auto px-4">
        <ul className="flex gap-2">
          {visible.map((c) => (
            <li key={c.id}>
              <a href={`#${c.id}`} className="inline-flex h-8 items-center rounded-pill bg-primary-100 px-3 text-xs font-semibold whitespace-nowrap text-primary-700 hover:bg-primary-700 hover:text-white">
                {c.category}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <p className="sr-only" role="status">{q ? t("results", { count: visible.reduce((n, c) => n + c.items.length, 0) }) : ""}</p>
      {visible.length === 0 && <p className="mt-8 rounded-card border border-ink-100 bg-white p-6 text-ink-700">{t("noResults")}</p>}
      <div className="mt-8 flex flex-col gap-8">
        {visible.map((c) => (
          <section key={c.id} id={c.id} className="scroll-mt-32" aria-labelledby={`${c.id}-h`}>
            <h2 id={`${c.id}-h`} className="text-h3 mb-4 text-ink-900">{c.category}</h2>
            <div className="flex flex-col gap-4">
              {c.items.map((f, idx) => (
                <details key={f.question} open={q || idx === 0 ? true : undefined} className="group rounded-card border border-ink-300 bg-white px-5 transition-colors open:border-primary-700 hover:border-primary-500">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 text-sm font-semibold text-ink-900 lg:text-base [&::-webkit-details-marker]:hidden">
                    {f.question}
                    <ChevronDown className="size-5 shrink-0 transition-transform group-open:rotate-180" aria-hidden />
                  </summary>
                  <RichHtml html={f.answer_html} className="rich-text-compact -mt-1 pb-4 text-sm" />
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
