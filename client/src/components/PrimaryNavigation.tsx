import type { MouseEvent } from "react";
import { M3eNavMenu, M3eNavMenuItem } from "@m3e/react/nav-menu";
import { M3eNavBar, M3eNavItem } from "@m3e/react/nav-bar";
import { matchPath, useLinkClickHandler, useLocation } from "react-router-dom";
import { t } from "../i18n";
import { isPrimaryRoute, primaryDestinations } from "../lib/primaryRoutes";
import { useAuth } from "../lib/store";
import { Icon } from "./ui";

function NavigationItem({
  destination,
  selected,
  unreadCount,
  desktop = false,
  replace,
}: {
  destination: (typeof primaryDestinations)[number];
  selected: boolean;
  unreadCount: number;
  desktop?: boolean;
  replace: boolean;
}) {
  const navigate = useLinkClickHandler<HTMLElement>(destination.path, {
    replace: replace || undefined,
  });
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
  return primaryDestinations.find(({ path }) =>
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
  const signedIn = useAuth((state) => !!state.user);
  const current = currentDestination(pathname);
  const onPrimaryRoute = isPrimaryRoute(pathname);
  const items = primaryDestinations.map((destination) => (
    <NavigationItem
      key={destination.path}
      destination={destination}
      selected={current === destination}
      unreadCount={unreadCount}
      desktop={desktop}
      replace={onPrimaryRoute && (signedIn || !destination.requiresLogin)}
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
