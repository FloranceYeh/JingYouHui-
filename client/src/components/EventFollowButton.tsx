import { useId } from "react";
import { M3eIconButton } from "@m3e/react/icon-button";
import { M3eTooltip } from "@m3e/react/tooltip";
import { useLocation, useNavigate } from "react-router-dom";
import { t } from "../i18n";
import { useCommand } from "../lib/api";
import { useAuth } from "../lib/store";
import type { Competition } from "../lib/types";
import { ErrorNotice, Icon } from "./ui";

export function EventFollowButton({
  event,
  campus = false,
}: {
  event: Competition;
  campus?: boolean;
}) {
  const buttonId = useId();
  const user = useAuth((state) => state.user);
  const command = useCommand();
  const navigate = useNavigate();
  const location = useLocation();
  const label = t(
    event.isFollowing ? "cards.unfollowEvent" : "cards.followEvent",
    { event: event.name },
  );
  if (event.status !== "APPROVED" && !event.isFollowing) return null;
  function toggle() {
    if (!user) {
      void navigate("/account/login", {
        state: { from: location.pathname + location.search },
      });
      return;
    }
    command.mutate({
      path:
        "/competitions/" +
        event.id +
        "/follow" +
        (campus ? "?scope=campus" : ""),
      method: event.isFollowing ? "DELETE" : "PUT",
    });
  }
  return (
    <>
      <M3eIconButton
        aria-label={label}
        id={buttonId}
        toggle
        selected={!!event.isFollowing}
        variant={event.isFollowing ? "tonal" : "standard"}
        disabled={command.isPending}
        onClickCapture={(click) => {
          // Keep M3E's selected state synchronized with the saved follow.
          click.preventDefault();
          if (!command.isPending) toggle();
        }}
      >
        <Icon
          name={
            event.isFollowing ? "notifications_active" : "notifications_none"
          }
        />
      </M3eIconButton>
      <M3eTooltip htmlFor={buttonId}>{label}</M3eTooltip>
      <ErrorNotice error={command.error} />
    </>
  );
}
