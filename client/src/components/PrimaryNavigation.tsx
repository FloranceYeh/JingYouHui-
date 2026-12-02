import type { MouseEvent } from "react";
import { M3eNavMenu, M3eNavMenuItem } from "@m3e/react/nav-menu";
import { M3eNavBar, M3eNavItem } from "@m3e/react/nav-bar";
import { matchPath, useLinkClickHandler, useLocation } from "react-router-dom";
import { t } from "../i18n";
import { Icon } from "./ui";

const destinations = [
  { path: "/", label: "App.home", icon: "explore" },
  { path: "/events", label: "App.events", icon: "emoji_events" },
  { path: "/teams", label: "App.teams", icon: "groups" },
  { path: "/messages", label: "App.messages", icon: "notifications" },
  { path: "/account/profile", label: "App.mine", icon: "person" },
];
function NavigationItem({
  destination,
  selected,
  unreadCount,
  desktop = false,
}: {
  destination: (typeof destinations)[number];
  selected: boolean;
  unreadCount: number;
  desktop?: boolean;
}) {
  const navigate = useLinkClickHandler<HTMLElement>(destination.path);
  const label = t(destination.label);
  const hasUnread = destination.path === "/messages" && unreadCount > 0;

  function handleClick(event: MouseEvent<HTMLElement>) {
    navigate(event);
    // Modified link clicks keep their native action without changing this tab's selection.
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
      event.stopPropagation();
    }
  }

  if (desktop) {
    return (
      <M3eNavMenuItem
        href={destination.path}
        selected={selected}
        aria-current={selected ? "page" : undefined}
        onClickCapture={handleClick}
      >
        <Icon name={destination.icon} slot="icon" />
        <span slot="label">{label}</span>
        {hasUnread && <span slot="badge">{unreadCount}</span>}
      </M3eNavMenuItem>
    );
  }

  return (
    <M3eNavItem
      href={destination.path}
      selected={selected}
      aria-current={selected ? "page" : undefined}
      onClickCapture={handleClick}
    >
      <Icon name={destination.icon} slot="icon" />
      {label}
      {hasUnread && <span className="nav-unread ml-1">({unreadCount})</span>}
    </M3eNavItem>
  );
}

export function currentDestination(pathname: string) {
  return destinations.find(({ path }) =>
    path === "/"
      ? pathname === "/"
      : matchPath(
          { path: path === "/account/profile" ? "/account" : path, end: false },
          pathname,
        ),
  );
}

export function PrimaryNavigation({
  desktop = false,
  unreadCount,
}: {
  desktop?: boolean;
  unreadCount: number;
}) {
  const { pathname } = useLocation();
  const current = currentDestination(pathname);
  const items = destinations.map((destination) => (
    <NavigationItem
      key={destination.path}
      destination={destination}
      selected={current === destination}
      unreadCount={unreadCount}
      desktop={desktop}
    />
  ));

  return desktop ? (
    <M3eNavMenu aria-label={t("App.mainNavigation")}>{items}</M3eNavMenu>
  ) : (
    <nav className="mobile-nav" aria-label={t("App.mainNavigation")}>
      <M3eNavBar>{items}</M3eNavBar>
    </nav>
  );
}
