import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { ArrowRight, Baby, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";

/** Cancellation and children policies. Text from the Cancellation policy page is clamped, with a link to the full page. */
export function Policies({ cancellation, cancellationPage = false, childrenPolicy }: { cancellation: string; cancellationPage?: boolean; childrenPolicy: string }) {
  const t = useTranslations("trip");
  const items = [
    { icon: <ShieldCheck className="size-6" aria-hidden />, title: t("cancellationPolicy"), text: cancellation, page: cancellationPage },
    { icon: <Baby className="size-6" aria-hidden />, title: t("childrenPolicy"), text: childrenPolicy, page: false },
  ];
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {items.map((p) => (
        <div key={p.title} className="flex flex-col rounded-card border border-ink-100 bg-white p-6">
          <h3 className="flex items-center gap-3 text-[22px] font-semibold text-ink-900">
            <span className="text-ink-900">{p.icon}</span>
            {p.title}
          </h3>
          <p className={cn("mt-3 whitespace-pre-line text-ink-700", p.page && "line-clamp-6")}>{p.text}</p>
          {p.page && (
            <Link href="/cancellation-policy" className="mt-3 inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-primary-700 hover:underline">
              {t("readFullPolicy")} <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
            </Link>
          )}
        </div>
      ))}
    </div>
  );
}
