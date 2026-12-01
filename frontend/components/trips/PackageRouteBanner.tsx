import { Badge, BadgeIcons } from "@/components/ui/Badge";
import type { PackageStage } from "@/lib/api/types";
import { Bus, Car } from "lucide-react";
import { useTranslations } from "next-intl";

/** Figma Package / Desktop (102:17794): "Transfers included" banner and the horizontal "Your route" strip. */
export function PackageRouteBanner({ stages }: { stages: PackageStage[] }) {
  const t = useTranslations("package");
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-card border border-primary-500/40 bg-primary-100 p-4 sm:flex-row sm:items-center sm:justify-between md:p-5">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-700 text-white"><Bus className="size-5" aria-hidden /></span>
          <div>
            <p className="font-display text-[22px] font-semibold leading-7 text-ink-900">{t("transfersIncluded")}</p>
            <p className="mt-1 text-sm text-ink-700">{t("bannerText")}</p>
          </div>
        </div>
        <Badge tone="neutral" icon={BadgeIcons.transfers} className="self-start sm:self-center">
          {t("transferIncluded")} <span className="text-ink-500">{t("noExtraCharge")}</span>
        </Badge>
      </div>
      <div>
        <p className="text-eyebrow mb-2 text-brand-700">{t("yourRoute")}</p>
        <ol className="no-scrollbar flex items-center overflow-x-auto pb-1" aria-label={t("route")}>
          {stages.map((s, i) => (
            <li key={s.destination + i} className="flex min-w-0 flex-1 items-center last:flex-none">
              <span className="inline-flex shrink-0 items-center gap-2 rounded-pill border-2 border-primary-700 bg-primary-100 py-1 pe-4 ps-1">
                <span className="grid size-7 place-items-center rounded-full bg-primary-700 text-xs font-semibold text-white" aria-hidden>{i + 1}</span>
                <span className="leading-tight">
                  <span className="block text-sm font-semibold text-ink-900">{s.destination}</span>
                  <span className="block text-xs text-ink-700">{t("days", { count: s.days })}</span>
                </span>
              </span>
              {i < stages.length - 1 && (
                <span className="flex min-w-10 flex-1 items-center" aria-hidden>
                  <span className="h-0.5 flex-1 bg-primary-500/50" />
                  <span className="grid size-6 place-items-center rounded-full border border-primary-500/50 bg-white text-primary-700"><Car className="size-3.5" /></span>
                  <span className="h-0.5 flex-1 bg-primary-500/50" />
                </span>
              )}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
