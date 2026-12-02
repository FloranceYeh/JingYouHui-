import { useEffect, useRef } from "react";
import { matchPath, useLinkClickHandler, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { M3eFab } from "@m3e/react/fab";
import {
  M3eFabMenu,
  M3eFabMenuItem,
  M3eFabMenuTrigger,
} from "@m3e/react/fab-menu";
import type { M3eFabMenuElement } from "@m3e/web/fab-menu";
import { t } from "../i18n";
import { get } from "../lib/api";
import type { Competition } from "../lib/types";
import { Icon } from "./ui";

const menuRoutes = ["/", "/events", "/teams", "/account/my-teams"];

export function CreateMenu() {
  const { pathname } = useLocation();
  const eventId = matchPath("/events/:id", pathname)?.params.id;
  const detailId = eventId && /^\d+$/.test(eventId) ? eventId : undefined;
  const eventTeamsId = matchPath("/events/:id/teams", pathname)?.params.id;
  const competitionId = detailId ?? eventTeamsId;
  const menu = useRef<M3eFabMenuElement>(null);
  const event = useQuery({
    queryKey: ["event", detailId],
    queryFn: () => get<Competition>("/competitions/" + detailId),
    enabled: !!detailId,
  });
  const createTeamPath = competitionId
    ? `/teams/create?${new URLSearchParams({ competitionId })}`
    : "/teams/create";
  const openSubmit = useLinkClickHandler<HTMLElement>("/events/submit");
  const openCreateTeam = useLinkClickHandler<HTMLElement>(createTeamPath);
  const visible =
    !!competitionId || menuRoutes.some((path) => matchPath(path, pathname));
  const canCreateTeam =
    !detailId || (!!event.data && new Date(event.data.signEnd) > new Date());

  useEffect(() => {
    menu.current?.hide();
  }, [pathname]);

  if (!visible) return null;

  return (
    <div className="create-menu">
      <M3eFab variant="primary" size="small" aria-label={t("App.createMenu")}>
        <M3eFabMenuTrigger htmlFor="create-menu">
          <Icon name="add" />
        </M3eFabMenuTrigger>
      </M3eFab>
      <M3eFabMenu
        id="create-menu"
        ref={menu}
        variant="primary"
        aria-label={t("App.createMenu")}
      >
        <M3eFabMenuItem
          href="/events/submit"
          onClickCapture={(click) => {
            openSubmit(click);
            if (click.defaultPrevented) menu.current?.hide();
          }}
        >
          <Icon name="emoji_events" slot="icon" />
          {t("Discover.submitEvent")}
        </M3eFabMenuItem>
        <M3eFabMenuItem
          href={canCreateTeam ? createTeamPath : undefined}
          disabled={!canCreateTeam}
          onClickCapture={(click) => {
            if (!canCreateTeam) return;
            openCreateTeam(click);
            if (click.defaultPrevented) menu.current?.hide();
          }}
        >
          <Icon name="group_add" slot="icon" />
          {t("Discover.createTeam")}
        </M3eFabMenuItem>
      </M3eFabMenu>
    </div>
  );
}
