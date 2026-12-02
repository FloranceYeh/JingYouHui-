import { t } from "../i18n";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useIsFetching, useQuery } from "@tanstack/react-query";
import {
  Link,
  Outlet,
  useLinkClickHandler,
  useLocation,
} from "react-router-dom";
import { M3eNavRail } from "@m3e/react/nav-rail";
import { M3eNavBar, M3eNavItem } from "@m3e/react/nav-bar";
import { M3eContentPane } from "@m3e/react/content-pane";
import { M3eLinearProgressIndicator } from "@m3e/react/progress-indicator";
import { get } from "../lib/api";
import { useAuth } from "../lib/store";
import type { Account } from "../lib/types";
import { Go, Icon } from "../components/ui";
import { UserAvatar } from "../components/UserAvatar";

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
}: {
  destination: (typeof destinations)[number];
  selected: boolean;
  unreadCount: number;
}) {
  // Capture clicks before M3E schedules native link activation.
  const handleClick = useLinkClickHandler<HTMLElement>(destination.path);
  return (
    <M3eNavItem
      href={destination.path}
      selected={selected}
      aria-current={selected ? "page" : undefined}
      onClickCapture={handleClick}
    >
      <Icon name={destination.icon} slot="icon" />
      {t(destination.label)}
      {destination.path === "/messages" && unreadCount > 0 && (
        <span className="ml-1">({unreadCount})</span>
      )}
    </M3eNavItem>
  );
}
function MainContent() {
  const location = useLocation();
  const fetching = useIsFetching({
    predicate: (query) =>
      query.getObserversCount() > 0 &&
      !["me", "unread"].includes(String(query.queryKey[0])),
  });
  return (
    <div className="page-content" aria-busy={fetching > 0}>
      {fetching > 0 && (
        <M3eLinearProgressIndicator
          className="page-progress"
          mode="indeterminate"
          aria-label={t("ui.loading")}
        />
      )}
      <div
        key={location.pathname}
        className="page-enter mx-auto w-full max-w-7xl px-4 py-6 sm:px-8 sm:py-8 xl:px-10"
      >
        <Outlet />
      </div>
    </div>
  );
}
export function MainLayout() {
  const { i18n } = useTranslation();
  const location = useLocation();
  const user = useAuth((state) => state.user);
  const token = useAuth((state) => state.token);
  const setUser = useAuth((state) => state.setUser);
  const unread = useQuery({
    queryKey: ["unread", user?.id],
    queryFn: () => get<{ count: number }>("/messages/unread-count"),
    enabled: !!token,
    refetchInterval: 15000,
  });
  const account = useQuery({
    queryKey: ["me", token],
    queryFn: () => get<Account>("/auth/me"),
    enabled: !!token,
  });
  useEffect(() => {
    if (account.data) setUser(account.data);
  }, [account.data, setUser]);
  useEffect(() => {
    document
      .getElementById("main-content")
      ?.shadowRoot?.querySelector(".scroll-container")
      ?.scrollTo(0, 0);
    document.documentElement.lang = i18n.resolvedLanguage ?? "zh-CN";
    document.title = t("App.pageTitle", {
      page: t(
        destinations.find(
          (item) =>
            item.path !== "/" &&
            location.pathname.startsWith(item.path.split("/profile")[0]),
        )?.label ?? "App.home",
      ),
    });
  }, [location.pathname, i18n.resolvedLanguage]);
  const selected = (path: string) =>
    path === "/"
      ? location.pathname === "/"
      : path.startsWith("/account")
        ? location.pathname.startsWith("/account")
        : location.pathname.startsWith(path);
  const navItems = destinations.map((destination) => (
    <NavigationItem
      key={destination.path}
      destination={destination}
      selected={selected(destination.path)}
      unreadCount={unread.data?.count ?? 0}
    />
  ));
  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        {t("App.skipContent")}
      </a>
      <aside className="sidebar">
        <Link className="brand" to="/">
          <span className="brand-mark">
            <Icon name="diversity_3" />
          </span>
          <span>
            {t("App.brand")}
            <small>{t("ui.appShortName")}</small>
          </span>
        </Link>
        <M3eNavRail mode="expanded" aria-label={t("App.mainNavigation")}>
          {navItems}
        </M3eNavRail>
        <div className="mt-auto px-6 pb-7">
          <Go to="/teams/create" icon="add" variant="tonal">
            {t("App.createTeam")}
          </Go>
          {user && (
            <div className="mt-7 flex items-center gap-3">
              <UserAvatar user={user} />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{user.name}</p>
                <p className="muted mt-1 truncate text-xs">{user.college}</p>
              </div>
            </div>
          )}
        </div>
      </aside>
      <div className="app-body">
        <header className="app-topbar">
          <Link
            className="flex items-center gap-2 font-semibold lg:hidden"
            to="/"
          >
            <Icon name="diversity_3" />
            {t("App.brand")}
          </Link>
          <p className="muted hidden text-sm lg:block">{t("App.tagline")}</p>
          <div className="ml-auto flex items-center gap-2">
            {user?.role === "ADMIN" && (
              <Go
                to="/admin/dashboard"
                variant="text"
                icon="admin_panel_settings"
              >
                {t("App.admin")}
              </Go>
            )}
            <Go
              to={user ? "/account/settings" : "/account/login"}
              variant="text"
              icon={user ? "tune" : "login"}
            >
              {user ? t("App.settings") : t("App.login")}
            </Go>
          </div>
        </header>
        <M3eContentPane
          id="main-content"
          className="main-pane"
          role="main"
          tabIndex={-1}
        >
          <MainContent />
        </M3eContentPane>
      </div>
      <nav className="mobile-nav" aria-label={t("App.mainNavigation")}>
        <M3eNavBar>{navItems}</M3eNavBar>
      </nav>
    </div>
  );
}
