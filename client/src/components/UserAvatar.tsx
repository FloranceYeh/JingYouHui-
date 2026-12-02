import { useState } from "react";
import { M3eAvatar } from "@m3e/react/avatar";
import { t } from "../i18n";
import { assetUrl } from "../lib/api";
import type { PublicUser } from "../lib/types";

export function UserAvatar({
  user,
  size = "small",
}: {
  user: Pick<PublicUser, "name" | "avatar">;
  size?: "small" | "large";
}) {
  const src = assetUrl(user.avatar);
  const [failedSrc, setFailedSrc] = useState<string>();
  const label = t("Account.avatarAlt", { name: user.name });
  return (
    <M3eAvatar className={"avatar-" + size} role="img" aria-label={label}>
      {src && src !== failedSrc ? (
        <img src={src} alt="" onError={() => setFailedSrc(src)} />
      ) : (
        Array.from(user.name.trim())[0]
      )}
    </M3eAvatar>
  );
}
