"use client";

import type { RoomSummary } from "@/lib/api/types";
import { favouriteKey, useFavourites } from "@/lib/favourites";
import { cn } from "@/lib/utils";
import { Check, Heart, Share2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

/** "Save" (favourites) and "Share" buttons of the room page overview (Figma "Room detail", 121:325874). */
export function RoomActions({ room }: { room: RoomSummary }) {
  const t = useTranslations("roomPage");
  const tf = useTranslations("favourite");
  const { has, toggle } = useFavourites();
  const key = favouriteKey("room", room.id);
  const saved = has(key);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(id);
  }, [copied]);

  const share = async () => {
    const url = window.location.href.split("#")[0];
    try {
      if (navigator.share) await navigator.share({ title: room.name, url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
      }
    } catch {
      /* share sheet dismissed or clipboard blocked */
    }
  };

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        aria-pressed={saved}
        aria-label={saved ? tf("remove", { name: room.name }) : tf("add", { name: room.name })}
        onClick={() => toggle({ kind: "room", key, item: room })}
        className="inline-flex h-10 items-center gap-1.5 rounded-control border border-primary-700 bg-white px-4 text-sm font-semibold text-primary-700 hover:bg-primary-100"
      >
        <Heart className={cn("size-4", saved && "fill-cta-600 text-cta-600")} aria-hidden />
        {saved ? t("saved") : t("save")}
      </button>
      <button type="button" onClick={share} className="inline-flex h-10 items-center gap-1.5 rounded-control px-3 text-sm font-semibold text-primary-700 hover:bg-primary-100">
        {copied ? <Check className="size-4 text-success" aria-hidden /> : <Share2 className="size-4" aria-hidden />}
        <span aria-live="polite">{copied ? t("linkCopied") : t("share")}</span>
      </button>
    </div>
  );
}
