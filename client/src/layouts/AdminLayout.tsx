import { t } from "../i18n";
import { Outlet } from "react-router-dom";
import { SectionNavigation } from "../components/SectionNavigation";

export function AdminLayout() {
  return (
    <>
      <SectionNavigation
        label={t("App.adminNavigation")}
        items={[
          { to: "/admin/dashboard", label: t("App.overview") },
          { to: "/admin/competitions", label: t("App.reviewEvents") },
          { to: "/admin/admissions", label: t("Admission.reviewTitle") },
          { to: "/admin/recruits", label: t("App.reviewRecruits") },
          { to: "/admin/teams", label: t("Admin.teams") },
          { to: "/admin/users", label: t("Admin.users") },
        ]}
      />
      <Outlet />
    </>
  );
}
