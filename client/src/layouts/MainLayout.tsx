import { t } from "../i18n";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useIsFetching, useQuery } from "@tanstack/react-query";
import { matchPath, Outlet, useLocation } from "react-router-dom";
import { M3eContentPane } from "@m3e/react/content-pane";
import type { M3eContentPaneElement } from "@m3e/web/content-pane";
import { M3eLinearProgressIndicator } from "@m3e/react/progress-indicator";
import { get } from "../lib/api";
import { useAuth } from "../lib/store";
import { useSyncSystemNotifications } from "../lib/systemNotifications";
import type { Account } from "../lib/types";
import { PageTitleTarget } from "../components/ui";
import { AppTopBar } from "../components/AppTopBar";
import { AppSidebar } from "../components/AppSidebar";
import {
  currentDestination,
  PrimaryNavigation,
} from "../components/PrimaryNavigation";
import { CreateMenu } from "../components/CreateMenu";

function MainContent() {
  const fetching = useIsFetching({
    predicate: (query) =>
      query.getObserversCount() > 0 &&
      !["me", "unread", "system-notifications"].includes(
        String(query.queryKey[0]),
      ),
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
      <div className="page-container">
        <Outlet />
      </div>
    </div>
  );
}
export function MainLayout() {
  const pane = useRef<M3eContentPaneElement>(null);
  const [pageTitleTarget, setPageTitleTarget] = useState<HTMLDivElement | null>(
    null,
  );
  const { i18n } = useTranslation();
  const location = useLocation();
  const user = useAuth((state) => state.user);
  const schoolId = useAuth((state) => state.school?.id);
  const token = useAuth((state) => state.token);
  const setUser = useAuth((state) => state.setUser);
  useSyncSystemNotifications(user?.id, schoolId, !!token);
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return;
    const root = document.documentElement;
    let restingHeight = innerHeight;
    const sync = () => {
      if (!document.activeElement?.matches("input, textarea"))
        restingHeight = innerHeight;
      root.toggleAttribute(
        "data-keyboard-open",
        view.scale === 1 && restingHeight - view.height > 100,
      );
      root.style.setProperty(
        "--visible-bottom",
        `${view.offsetTop + view.height}px`,
      );
    };
    sync();
    view.addEventListener("resize", sync);
    view.addEventListener("scroll", sync);
    return () => {
      view.removeEventListener("resize", sync);
      view.removeEventListener("scroll", sync);
      root.removeAttribute("data-keyboard-open");
      root.style.removeProperty("--visible-bottom");
    };
  }, []);
  const unread = useQuery({
    queryKey: ["unread", user?.id, schoolId],
    queryFn: () => get<{ count: number }>("/messages/unread-count"),
    enabled: !!token,
    refetchInterval: 15000,
  });
  const account = useQuery({
    queryKey: ["me", token],
    queryFn: () => get<Account>("/auth/me"),
    refetchInterval: 15000,
    enabled: !!token,
  });
  useEffect(() => {
    if (account.data) setUser(account.data);
  }, [account.data, setUser]);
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
        matchPath("/admin/*", location.pathname)
          ? "Admin.title"
          : (currentDestination(location.pathname)?.label ?? "App.home"),
      ),
    });
  }, [location.pathname, i18n.resolvedLanguage]);
  const unreadCount = unread.data?.count ?? 0;

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        {t("App.skipContent")}
      </a>
      <AppSidebar user={user} unreadCount={unreadCount} />
      <div className="app-body">
        <AppTopBar user={user} titleRef={setPageTitleTarget} />
        <M3eContentPane
          ref={pane}
          id="main-content"
          className="main-pane"
          role="main"
          tabIndex={-1}
        >
          <PageTitleTarget.Provider value={pageTitleTarget}>
            <MainContent key={schoolId} />
          </PageTitleTarget.Provider>
        </M3eContentPane>
        <CreateMenu key={schoolId} />
      </div>
      <PrimaryNavigation unreadCount={unreadCount} />
    </div>
  );
}
