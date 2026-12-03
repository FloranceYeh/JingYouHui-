import { t } from "../i18n";
import { assetUrl } from "../lib/api";
import type { Competition } from "../lib/types";

export function EventPoster({
  event,
  thumbnail = false,
}: {
  event: Competition;
  thumbnail?: boolean;
}) {
  if (!event.poster) return null;
  return (
    <img
      src={assetUrl(event.poster)}
      alt={t("Discover.posterAlt", { name: event.name })}
      loading={thumbnail ? "lazy" : undefined}
      className={
        thumbnail
          ? "aspect-video w-full rounded-xl object-cover"
          : "mx-auto mb-4 max-h-[60dvh] max-w-full rounded-xl object-contain"
      }
    />
  );
}
