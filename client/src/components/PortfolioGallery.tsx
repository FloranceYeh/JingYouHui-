import { useEffect, useState } from "react";
import { M3eButton } from "@m3e/react/button";
import { t } from "../i18n";
import { api, useCommand } from "../lib/api";
import type { PortfolioImage, PortfolioSection } from "../lib/types";
import { ErrorNotice } from "./ui";

type Owner = { id: number; schoolId: number };

function GalleryPhoto({
  userId,
  schoolId,
  id,
  label,
}: {
  userId: number;
  schoolId?: number;
  id: number;
  label: string;
}) {
  const [url, setUrl] = useState<string>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    let objectUrl: string | undefined;
    setUrl(undefined);
    setFailed(false);
    void api
      .get<Blob>(`/users/${userId}/images/${id}`, {
        responseType: "blob",
        signal: controller.signal,
        headers: schoolId ? { "X-School-Id": String(schoolId) } : undefined,
      })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(data);
        setUrl(objectUrl);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [userId, schoolId, id]);
  return url ? (
    <a href={url} target="_blank" rel="noreferrer">
      <img
        className="w-full rounded-lg object-contain max-h-64"
        src={url}
        alt={label}
      />
    </a>
  ) : (
    <p className="muted text-sm">
      {t(failed ? "Account.portfolioImageError" : "Account.portfolioLoading")}
    </p>
  );
}

export function PortfolioGallery({
  owner,
  section,
  images,
  editable = false,
}: {
  owner: Owner;
  section: PortfolioSection;
  images: PortfolioImage[];
  editable?: boolean;
}) {
  const command = useCommand();
  const sectionLabel = t(`Account.${section}`);
  const canAdd = images.length < 6 && !command.isPending;
  return (
    <div className="grid gap-2">
      {images.length > 0 && (
        <ul className="grid grid-cols-2 gap-3">
          {images.map(({ id }, index) => {
            const label = t("Account.portfolioImageAlt", {
              section: sectionLabel,
              number: index + 1,
            });
            return (
              <li key={id} className="min-w-0">
                <GalleryPhoto
                  userId={owner.id}
                  schoolId={editable ? owner.schoolId : undefined}
                  id={id}
                  label={label}
                />
                {editable && (
                  <M3eButton
                    type="button"
                    variant="text"
                    disabled={command.isPending}
                    aria-label={t("Account.portfolioRemove", { name: label })}
                    onClick={() =>
                      command.mutate({
                        path: "/users/profile/images/" + id,
                        method: "DELETE",
                      })
                    }
                  >
                    {t("Account.removeImage")}
                  </M3eButton>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {editable && (
        <>
          <label className="text-primary w-fit cursor-pointer rounded-sm text-sm focus-within:outline">
            {command.isPending
              ? t("Account.portfolioSaving")
              : t("Account.portfolioUpload", { section: sectionLabel })}
            <input
              className="sr-only"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={!canAdd}
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (!file) return;
                const data = new FormData();
                data.append("file", file);
                command.mutate({
                  path: "/users/profile/images/" + section,
                  data,
                });
              }}
            />
          </label>
          <p className="muted text-xs">
            {t("Account.portfolioImageHint", { count: images.length })}
          </p>
          <ErrorNotice error={command.error} />
        </>
      )}
    </div>
  );
}
