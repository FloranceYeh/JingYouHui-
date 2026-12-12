import { useState } from "react";
import { t } from "../i18n";
import { assetUrl } from "../lib/api";
import type { Competition } from "../lib/types";
import { Icon } from "./ui";

const categoryIcons: Record<string, string> = {
  PROGRAMMING: "terminal",
  INNOVATION: "lightbulb",
  ACADEMIC: "science",
  DESIGN: "palette",
};

export function EventPoster({
  event,
  thumbnail = false,
}: {
  event: Pick<Competition, "name" | "poster" | "type">;
  thumbnail?: boolean;
}) {
  const src = event.poster ? assetUrl(event.poster) : undefined;
  const [failedSrc, setFailedSrc] = useState<string>();
  if (thumbnail)
    return (
      <div
        className="event-cover"
        aria-hidden="true"
        data-category={event.type}
      >
        {src && src !== failedSrc ? (
          <img
            src={src}
            alt=""
            loading="lazy"
            onError={() => setFailedSrc(src)}
          />
        ) : (
          <span className="event-cover-art">
            <Icon name={categoryIcons[event.type] ?? "emoji_events"} />
          </span>
        )}
      </div>
    );
  if (!src || src === failedSrc) return null;
  return (
    <img
      src={src}
      alt={t("Discover.posterAlt", { name: event.name })}
      className="mx-auto mb-4 max-h-[60dvh] max-w-full rounded-xl object-contain"
      onError={() => setFailedSrc(src)}
    />
  );
}
