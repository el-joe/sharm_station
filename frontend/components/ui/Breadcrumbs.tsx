import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { ChevronRight } from "lucide-react";
import { Fragment } from "react";

export function Breadcrumbs({ items, label, className, separator = "chevron" }: { items: { label: string; href?: string }[]; label: string; className?: string; separator?: "chevron" | "slash" }) {
  return (
    <nav aria-label={label} className={cn("text-sm", className)}>
      <ol className="flex flex-wrap items-center gap-2">
        {items.map((item, i) => (
          <Fragment key={i}>
            <li>
              {item.href ? (
                <Link href={item.href} className="hover:underline">
                  {item.label}
                </Link>
              ) : (
                <span aria-current="page">{item.label}</span>
              )}
            </li>
            {i < items.length - 1 && (
              <li aria-hidden className="opacity-70">
                {separator === "slash" ? "/" : <ChevronRight className="size-3.5" />}
              </li>
            )}
          </Fragment>
        ))}
      </ol>
    </nav>
  );
}
