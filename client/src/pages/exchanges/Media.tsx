import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import { ErrorNotice } from "../../components/ui";
import { t } from "../../i18n";
import type { ExchangeMedia } from "./types";

export function Attachment({
  item,
  index,
}: {
  item: ExchangeMedia;
  index: number;
}) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState<unknown>(null);
  useEffect(() => {
    const controller = new AbortController();
    let objectUrl = "";
    setUrl("");
    setError(null);
    void api
      .get<Blob>(item.url.replace(/^\/api\//, "/"), {
        responseType: "blob",
        signal: controller.signal,
        timeout: 120000,
      })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(data);
        setUrl(objectUrl);
      })
      .catch((reason) => {
        if (!controller.signal.aborted) setError(reason);
      });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [item.url]);
  if (error) return <ErrorNotice error={error} />;
  if (!url) return <span role="status">{t("Exchange.loadingMedia")}</span>;
  if (item.kind === "file")
    return (
      <a className="ex-download" href={url} download={item.name || "附件"}>
        下载附件 · {item.name || "文件"}
      </a>
    );
  return item.kind === "video" ? (
    <video
      className="w-full max-h-96 rounded-xl bg-black"
      controls
      playsInline
      preload="metadata"
      aria-label={t("Exchange.video")}
      src={url}
    />
  ) : (
    <img
      className="max-w-full max-h-96 rounded-xl object-contain"
      src={url}
      alt={t("Exchange.image", { index: index + 1 })}
    />
  );
}
