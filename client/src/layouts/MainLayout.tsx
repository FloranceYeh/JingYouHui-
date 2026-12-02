import { t } from "../i18n";
import { useEffect, useRef, useState } from "react";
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
import type { M3eContentPaneElement } from "@m3e/web/content-pane";
import { M3eLinearProgressIndicator } from "@m3e/react/progress-indicator";
import { get } from "../lib/api";
import { useAuth } from "../lib/store";
import type { Account } from "../lib/types";
import { Go, Icon, PageTitleTarget } from "../components/ui";
import { UserAvatar } from "../components/UserAvatar";
import { CreateMenu } from "../components/CreateMenu";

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
        <span className="nav-unread ml-1">({unreadCount})</span>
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
      <div key={location.pathname} className="page-enter">
        <Outlet />
      </div>
    </div>
  );
}
export function MainLayout() {
  const shell = useRef<HTMLDivElement>(null);
  const pane = useRef<M3eContentPaneElement>(null);
  const [pageTitleTarget, setPageTitleTarget] = useState<HTMLDivElement | null>(
    null,
  );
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
    const viewport = window.visualViewport;
    const element = shell.current;
    if (!viewport || !element) return;

    // Safari can shrink the visual viewport without resizing the layout viewport.
    const updateHeight = () => {
      if (viewport.scale === 1 && viewport.height < window.innerHeight) {
        element.style.setProperty(
          "--app-viewport-height",
          `${viewport.height}px`,
        );
      } else {
        element.style.removeProperty("--app-viewport-height");
      }
    };
    updateHeight();
    viewport.addEventListener("resize", updateHeight);
    return () => viewport.removeEventListener("resize", updateHeight);
  }, []);
  useEffect(() => {
    const element = pane.current;
    // M3E 2.13 scrolls inside its shadow root and exposes no CSS part for it.
    void element?.updateComplete.then(() => {
      const scroller =
        element.shadowRoot?.querySelector<HTMLElement>(".scroll-container");
      if (!scroller) return;
      scroller.style.overscrollBehavior = "none";
      scroller.scrollTo(0, 0);
    });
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
    <div ref={shell} className="app-shell">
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
          {user && (
            <div className="mt-7 flex items-center gap-3">
              <UserAvatar user={user} />
              <div className="selectable-text min-w-0">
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
            className="topbar-home flex size-10 items-center justify-center lg:hidden"
            to="/"
            aria-label={t("App.brand")}
          >
            <Icon name="diversity_3" />
          </Link>
          <div className="topbar-page" ref={setPageTitleTarget} />
          <p className="topbar-fallback text-base font-semibold sm:text-xl">
            {t("App.brand")}
          </p>
          <div className="topbar-account flex items-center gap-1 sm:gap-2">
            {user?.role === "ADMIN" && (
              <Go
                to="/admin/dashboard"
                variant="text"
                icon="admin_panel_settings"
              >
                <span className="max-sm:sr-only">{t("App.admin")}</span>
              </Go>
            )}
            <Go
              to={user ? "/account/settings" : "/account/login"}
              variant="text"
              icon={user ? "tune" : "login"}
            >
              <span className="max-sm:sr-only">
                {user ? t("App.settings") : t("App.login")}
              </span>
            </Go>
          </div>
        </header>
        <M3eContentPane
          ref={pane}
          id="main-content"
          className="main-pane"
          role="main"
          tabIndex={-1}
        >
          <PageTitleTarget.Provider value={pageTitleTarget}>
            <MainContent />
          </PageTitleTarget.Provider>
        </M3eContentPane>
        <CreateMenu />
      </div>
      <nav className="mobile-nav" aria-label={t("App.mainNavigation")}>
        <M3eNavBar>{navItems}</M3eNavBar>
      </nav>
    </div>
  );
}
