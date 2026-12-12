import { useEffect, useId, useState } from "react";
import { M3eIconButton } from "@m3e/react/icon-button";
import { M3eTooltip } from "@m3e/react/tooltip";
import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Icon } from "./ui";
import { t } from "../i18n";

export const desktopWindow =
  isTauri() &&
  ["windows", "darwin", "linux"].includes(import.meta.env.TAURI_ENV_PLATFORM)
    ? getCurrentWindow()
    : null;

function WindowButton({
  label,
  icon,
  className,
  onClick,
}: {
  label: string;
  icon: string;
  className?: string;
  onClick: () => Promise<void>;
}) {
  const id = useId();
  return (
    <>
      <M3eIconButton
        id={id}
        type="button"
        className={className}
        aria-label={label}
        onClick={onClick}
      >
        <Icon name={icon} />
      </M3eIconButton>
      <M3eTooltip htmlFor={id}>{label}</M3eTooltip>
    </>
  );
}

export function WindowControls() {
  const [maximized, setMaximized] = useState(false);
  useEffect(() => {
    if (!desktopWindow) return;
    const current = desktopWindow;
    let active = true;
    async function sync() {
      const maximized = await current.isMaximized();
      if (active) setMaximized(maximized);
    }
    const listener = current.onResized(sync);
    void sync();
    return () => {
      active = false;
      void listener.then((unlisten) => unlisten());
    };
  }, []);

  if (!desktopWindow) return null;
  return (
    <div
      role="group"
      aria-label={t("App.windowControls")}
      data-tauri-drag-region="false"
      className="flex shrink-0 items-center"
    >
      <WindowButton
        icon="remove"
        label={t("App.minimizeWindow")}
        onClick={() => desktopWindow.minimize()}
      />
      <WindowButton
        className="[--m3e-icon-button-icon-size:18px]"
        icon={maximized ? "filter_none" : "crop_square"}
        label={t(maximized ? "App.restoreWindow" : "App.maximizeWindow")}
        onClick={() => desktopWindow.toggleMaximize()}
      />
      <WindowButton
        icon="close"
        label={t("App.closeWindow")}
        onClick={() => desktopWindow.close()}
      />
    </div>
  );
}
