import { t } from "../i18n";
import { Outlet, useLocation } from "react-router-dom";
import { Go } from "../components/ui";

export function AccountLayout() {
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
