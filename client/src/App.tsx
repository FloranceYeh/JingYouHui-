import { t } from "./i18n";
import { useEffect, useLayoutEffect } from "react";
import { useTranslation } from "react-i18next";
import { useIsFetching, useQuery } from "@tanstack/react-query";
import {
  BrowserRouter,
  Link,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLinkClickHandler,
  useLocation,
} from "react-router-dom";
import type { M3eThemeElement } from "@m3e/web/theme";
import { M3eNavRail } from "@m3e/react/nav-rail";
import { M3eNavBar, M3eNavItem } from "@m3e/react/nav-bar";
import { M3eContentPane } from "@m3e/react/content-pane";
import { M3eLinearProgressIndicator } from "@m3e/react/progress-indicator";
import { get } from "./lib/api";
import { useAuth, useTheme } from "./lib/store";
import type { Account } from "./lib/types";
import { Empty, Go, Icon } from "./components/ui";
import { UserAvatar } from "./components/UserAvatar";
import {
  HomePage,
  EventDetailPage,
  EventListPage,
  TeamListPage,
} from "./pages/Discover";
import {
  EventSubmitPage,
  TeamApplyPage,
  TeamCreatePage,
  TeamDetailPage,
  TeamManagePage,
} from "./pages/Teams";
import {
  LoginPage,
  MessagesPage,
  MyApplicationsPage,
  MyTeamsPage,
  ProfilePage,
  PublicUserPage,
  SettingsPage,
} from "./pages/Account";
import { AdminDashboard, AdminReviewPage } from "./pages/Admin";
import { AdmissionPage } from "./pages/Admission";
import { AdmissionReviewPage } from "./pages/AdmissionReview";
import "./App.css";

function Protected({ admin = false }: { admin?: boolean }) {
  const user = useAuth((state) => state.user);
  const location = useLocation();
  if (!user)
    return (
      <Navigate
        to="/account/login"
        state={{ from: location.pathname + location.search }}
        replace
      />
    );
  if (admin && user.role !== "ADMIN")
    return <Empty title={t("App.adminRequired")} />;
  return <Outlet />;
}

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

function Shell() {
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
    window.scrollTo(0, 0);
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
      <div className="min-w-0">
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

function AccountLayout() {
  const location = useLocation();
  return (
    <>
      <nav
        className="mb-8 flex flex-wrap gap-2"
        aria-label={t("App.accountNavigation")}
      >
        {[
          ["profile", t("App.profile")],
          ["my-teams", t("App.myTeams")],
          ["applications", t("App.myApplications")],
          ["settings", t("App.accountSettings")],
        ].map(([path, label]) => (
          <Go
            key={path}
            to={"/account/" + path}
            variant={location.pathname.endsWith(path) ? "tonal" : "text"}
          >
            {label}
          </Go>
        ))}
      </nav>
      <Outlet />
    </>
  );
}
function AdminLayout() {
  return (
    <>
      <nav
        className="mb-8 flex flex-wrap gap-2"
        aria-label={t("App.adminNavigation")}
      >
        <Go to="/admin/dashboard" variant="text">
          {t("App.overview")}
        </Go>
        <Go to="/admin/competitions" variant="text">
          {t("App.reviewEvents")}
        </Go>
        <Go to="/admin/admissions" variant="text">
          {t("Admission.reviewTitle")}
        </Go>
        <Go to="/admin/recruits" variant="text">
          {t("App.reviewRecruits")}
        </Go>
      </nav>
      <Outlet />
    </>
  );
}
export default function App() {
  useTranslation();
  const scheme = useTheme((state) => state.scheme);
  useLayoutEffect(() => {
    document.documentElement.style.colorScheme =
      scheme === "auto" ? "light dark" : scheme;
    document.querySelector<M3eThemeElement>("m3e-theme")!.scheme = scheme;
  }, [scheme]);
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Shell />}>
          <Route index element={<HomePage />} />
          <Route path="/events" element={<EventListPage />} />
          <Route path="/events/:id" element={<EventDetailPage />} />
          <Route path="/events/:id/teams" element={<TeamListPage />} />
          <Route path="/teams" element={<TeamListPage />} />
          <Route path="/teams/:id" element={<TeamDetailPage />} />
          <Route path="/users/:userId" element={<PublicUserPage />} />
          <Route path="/account/login" element={<LoginPage key="login" />} />
          <Route path="/account/register" element={<AdmissionPage />} />
          <Route element={<Protected />}>
            <Route path="/events/submit" element={<EventSubmitPage />} />
            <Route path="/teams/create" element={<TeamCreatePage />} />
            <Route path="/teams/:id/apply" element={<TeamApplyPage />} />
            <Route path="/teams/:id/manage" element={<TeamManagePage />} />
            <Route path="/messages" element={<MessagesPage />} />
            <Route path="/account" element={<AccountLayout />}>
              <Route index element={<Navigate to="profile" replace />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="my-teams" element={<MyTeamsPage />} />
              <Route path="applications" element={<MyApplicationsPage />} />
            </Route>
          </Route>
          <Route element={<Protected admin />}>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route path="admissions" element={<AdmissionReviewPage />} />
              <Route path="dashboard" element={<AdminDashboard />} />
              <Route
                path="competitions"
                element={<AdminReviewPage key="competitions" />}
              />
              <Route
                path="recruits"
                element={<AdminReviewPage recruits key="recruits" />}
              />
            </Route>
          </Route>
          <Route
            path="*"
            element={
              <Empty title={t("App.notFound")} icon="travel_explore">
                <Go to="/" variant="tonal">
                  {t("App.backHome")}
                </Go>
              </Empty>
            }
          />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
