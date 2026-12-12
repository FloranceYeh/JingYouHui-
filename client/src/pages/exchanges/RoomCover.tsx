import { useEffect, useState } from "react";
import { Icon } from "../../components/ui";
import { api, assetUrl } from "../../lib/api";
import { useAuth } from "../../lib/store";
import type { Room } from "./types";

export function RoomCover({ room }: { room: Room }) {
  const path = room.coverUrl;
  const scope = useAuth((s) => [s.school?.id, s.token].join("/"));
  const [picture, setPicture] = useState<{ key: string; src: string }>();
  const key = scope + "|" + path;
  useEffect(() => {
    if (!path?.startsWith("/api/")) return;
    const cancel = new AbortController();
    let url = "";
    api
      .get<Blob>(path.slice(4), { responseType: "blob", signal: cancel.signal })
      .then(({ data }) => {
        if (cancel.signal.aborted) return;
        url = URL.createObjectURL(data);
        setPicture({ key, src: url });
      })
      .catch(() => {});
    return () => {
      cancel.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [key, path]);
  const src = path?.startsWith("/api/")
    ? picture?.key === key
      ? picture.src
      : undefined
    : assetUrl(path ?? null);
  const [failed, setFailed] = useState("");
  const live = room.status === "live";
  return (
    <div className="room-cover" data-tone={room.id % 3}>
      <Icon
        name={room.roomType === "activity" ? "calendar_month" : "graphic_eq"}
      />
      {src && failed !== src && (
        <img src={src} alt="" loading="lazy" onError={() => setFailed(src)} />
      )}
      <span className="room-badge">
        <Icon name={live ? "sensors" : "history"} />
        {live ? "进行中" : "已归档"}
      </span>
    </div>
  );
}
