import { SchoolMenu } from "./SchoolMenu";
import type { Ref } from "react";
import {
  Link,
  useLinkClickHandler,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { M3eIconButton } from "@m3e/react/icon-button";
import { t } from "../i18n";
import { backFallback } from "../lib/backRoute";
import { isPrimaryRoute } from "../lib/primaryRoutes";
import type { Account } from "../lib/types";
import { Go, Icon } from "./ui";
import { desktopWindow, WindowControls } from "./WindowControls";

function TopBarLink({
  to,
  icon,
  label,
}: {
  to: string;
  icon: string;
  label: string;
}) {
  const handleClick = useLinkClickHandler<HTMLElement>(to);
  return (
    <>
      <M3eIconButton
        className="sm:hidden"
        href={to}
        aria-label={label}
        onClickCapture={handleClick}
      >
        <Icon name={icon} />
      </M3eIconButton>
      <div className="hidden sm:flex">
        <Go to={to} icon={icon} variant="text">
          {label}
        </Go>
      </div>
    </>
  );
}

export function AppTopBar({
  user,
  titleRef,
}: {
  user: Account | null;
  titleRef: Ref<HTMLDivElement>;
}) {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const showBack = !isPrimaryRoute(pathname);

  function goBack() {
    // BrowserRouter initializes idx to zero on an entry outside its history.
    const index = window.history.state?.idx;
    if (Number.isInteger(index) && index > 0) {
      void navigate(-1);
    } else {
      void navigate(backFallback(pathname, search), { replace: true });
    }
  }

  return (
    <header
      className="app-topbar"
      data-tauri-drag-region={desktopWindow ? "deep" : undefined}
    >
      {showBack ? (
        <M3eIconButton
          className="topbar-leading topbar-back"
          aria-label={t("App.back")}
          onClick={goBack}
        >
          <Icon name="arrow_back" />
        </M3eIconButton>
      ) : (
        <Link
          className="topbar-leading flex size-10 items-center justify-center lg:hidden"
          to="/"
          replace
          aria-label={t("App.brand")}
        >
          <img
            className="size-8"
            src={import.meta.env.BASE_URL + "app-icon.png"}
            alt=""
          />
        </Link>
      )}
      <div className="topbar-page" ref={titleRef} />
      <p className="topbar-fallback text-base font-semibold sm:text-xl">
        {t("App.brand")}
      </p>
      <div
        className="topbar-account flex items-center gap-1 sm:gap-2"
        data-tauri-drag-region="false"
      >
        {!user && (
          <TopBarLink to="/schools" icon="school" label={t("School.change")} />
        )}
        {user?.role === "SUPER_ADMIN" && <SchoolMenu />}
        {user && user.role !== "STUDENT" && (
          <TopBarLink
            to="/admin"
            icon="admin_panel_settings"
            label={t("App.admin")}
          />
        )}
        {!user && (
          <TopBarLink to="/account/login" icon="login" label={t("App.login")} />
        )}
        {desktopWindow && <WindowControls />}
      </div>
    </header>
  );
}
