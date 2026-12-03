import { t } from "../i18n";
import { Outlet } from "react-router-dom";
import { SectionNavigation } from "../components/SectionNavigation";

export function AccountLayout() {
  return (
    <>
      <SectionNavigation
        label={t("App.accountNavigation")}
        items={[
          { to: "/account/profile", label: t("App.profile") },
          { to: "/account/my-teams", label: t("App.myTeams") },
          { to: "/account/following", label: t("Account.following") },
          { to: "/account/applications", label: t("App.myApplications") },
          { to: "/account/settings", label: t("App.accountSettings") },
        ]}
      />
      <Outlet />
    </>
  );
}
