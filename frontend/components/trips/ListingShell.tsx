"use client";

import { SelectMenu } from "@/components/ui/SelectMenu";
import { Button } from "@/components/ui/Button";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { usePathname, useRouter } from "@/i18n/navigation";
import type { DestinationSummary, PaginationMeta, TripSort } from "@/lib/api/types";
import { useCurrency } from "@/lib/currency";
import { cn } from "@/lib/utils";
import { ArrowUpDown, SlidersHorizontal, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition, type ReactNode } from "react";
import { FilterPanel } from "./FilterPanel";
import { toQuery, type ListingKind, type ListingState } from "./filters";

/**
 * Listing chrome: desktop FilterSidebar, mobile FilterBottomSheet (CR-6),
 * sort, active filter chips. Results are server-rendered and passed as children.
 */
export function ListingShell({
  kind,
  state,
  meta,
  shown,
  destinations,
  children,
  resultsLabel,
  filtersTitle,
}: {
  kind: ListingKind;
  state: ListingState;
  meta: PaginationMeta;
  shown: number;
  destinations: DestinationSummary[];
  children: ReactNode;
  /** Optional results line (e.g. "Showing 1–9 of 18 Nile trips"); defaults to "{count} results". */
  resultsLabel?: ReactNode;
  /** Optional sidebar heading (packages: "Refine your journey"); defaults to "Filters". */
  filtersTitle?: string;
}) {
  const t = useTranslations("filters");
  const { format } = useCurrency();
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [draft, setDraft] = useState<ListingState>(state);

  const navigate = (next: ListingState) =>
    startTransition(() => router.push({ pathname, query: toQuery(next) }, { scroll: false }));

  const chips: { key: string; label: string; remove: Partial<ListingState> }[] = [];
  if (state.free_cancellation) chips.push({ key: "fc", label: t("freeCancellation"), remove: { free_cancellation: false } });
  state.type.forEach((ty) => chips.push({ key: ty, label: ty === "single_day" ? t("singleDay") : t("multiDay"), remove: { type: state.type.filter((x) => x !== ty) } }));
  if (state.booking_type) chips.push({ key: "bt", label: t(state.booking_type), remove: { booking_type: undefined } });
  if (state.destination) chips.push({ key: "d", label: destinations.find((d) => d.slug === state.destination)?.name ?? state.destination, remove: { destination: undefined } });
  if (state.pricing_mode) chips.push({ key: "pm", label: t(state.pricing_mode), remove: { pricing_mode: undefined } });
  if (state.price_min || state.price_max)
    chips.push({
      key: "p",
      label: state.price_min && state.price_max ? `${format(state.price_min)} – ${format(state.price_max)}` : state.price_max ? t("upTo", { price: format(state.price_max) }) : t("from", { price: format(state.price_min!) }),
      remove: { price_min: undefined, price_max: undefined },
    });
  const total = meta.total;
  const first = total ? (meta.current_page - 1) * meta.per_page + 1 : 0;

  const empty: ListingState = { type: [], free_cancellation: false, sort: state.sort, page: 1 };

  return (
    <div className="grid gap-8 lg:grid-cols-[280px_1fr]">
      <aside className="hidden lg:block" aria-label={t("title")}>
        <div className="sticky top-28 rounded-card border border-ink-100 bg-white p-5 shadow-card">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold">{filtersTitle ?? t("title")}</h2>
            {chips.length > 0 && (
              <button type="button" onClick={() => navigate(empty)} className="text-sm font-semibold text-primary-700 hover:underline">
                {t("clearAll")}
              </button>
            )}
          </div>
          <FilterPanel kind={kind} state={state} onChange={navigate} destinations={destinations} />
        </div>
      </aside>

      <div className={cn("min-w-0 transition-opacity", pending && "opacity-60")} aria-busy={pending}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-ink-700 max-lg:sr-only" role="status">
            {resultsLabel ?? (total > 0 ? t("showing", { from: first, to: first + shown - 1, total }) : t("results", { count: 0 }))}
          </p>
          <div className="flex items-center gap-2 max-lg:grid max-lg:w-full max-lg:grid-cols-2">
            <Button
              variant="outline"
              size="sm"
              className="h-11 w-full lg:hidden"
              icon={<SlidersHorizontal className="size-4" aria-hidden />}
              onClick={() => {
                setDraft(state);
                setSheetOpen(true);
              }}
            >
              {t("title")}
              {chips.length > 0 && ` (${chips.length})`}
            </Button>
            <div className="flex items-center gap-2 text-sm text-ink-700 max-lg:w-full">
              <span className="sr-only" id="listing-sort-label">{t("sortBy")}</span>
              {/* Figma: "Sort by" sits inside the 260px field, before the value. */}
              <div className="w-full lg:w-[260px]">
                <SelectMenu
                  aria-labelledby="listing-sort-label"
                  appearance="outline"
                  size="sm"
                  align="end"
                  leading={
                    <>
                      <ArrowUpDown aria-hidden className="sm:hidden" />
                      <span aria-hidden className="text-xs text-ink-500 max-sm:hidden">
                        {t("sortBy")}
                      </span>
                    </>
                  }
                  value={state.sort}
                  onChange={(e) => navigate({ ...state, sort: e.target.value as TripSort, page: 1 })}
                  className="h-11"
                >
                  {(["recommended", "price_asc", "price_desc", "newest"] as const).map((s) => (
                    <option key={s} value={s}>
                      {t(`sort.${s}`)}
                    </option>
                  ))}
                </SelectMenu>
              </div>
            </div>
          </div>
        </div>

        {chips.length > 0 && (
          <div className="no-scrollbar mb-6 flex items-center gap-2 max-lg:-mx-4 max-lg:overflow-x-auto max-lg:px-4 lg:flex-wrap">
          <ul className="flex gap-2 lg:flex-wrap" aria-label={t("active")}>
            {chips.map((c) => (
              <li key={c.key} className="shrink-0">
                <button
                  type="button"
                  onClick={() => navigate({ ...state, ...c.remove, page: 1 })}
                  className="inline-flex h-8 items-center gap-1.5 rounded-pill border border-primary-500 bg-primary-100 ps-3 pe-2 text-sm text-ink-900 hover:bg-primary-100/70"
                  aria-label={t("remove", { label: c.label })}
                >
                  {c.label}
                  <X className="size-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => navigate(empty)} className="ms-2 h-8 shrink-0 font-semibold text-primary-700 hover:underline">
            {t("clearAll")}
          </button>
          </div>
        )}

        {children}
      </div>

      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={t("title")}
        closeLabel={t("close")}
        className="lg:hidden"
        footer={
          <div className="flex flex-col gap-2">
            <Button
              size="lg"
              className="w-full"
              onClick={() => {
                setSheetOpen(false);
                navigate(draft);
              }}
            >
              {t("apply")}
            </Button>
            <button type="button" className="h-11 font-semibold text-primary-700" onClick={() => setDraft(empty)}>
              {t("clearAll")}
            </button>
          </div>
        }
      >
        <FilterPanel kind={kind} state={draft} onChange={setDraft} destinations={destinations} />
      </BottomSheet>
    </div>
  );
}
