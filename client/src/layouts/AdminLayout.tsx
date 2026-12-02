import { t } from "../i18n";
import { Outlet } from "react-router-dom";
import { Go } from "../components/ui";

export function AdminLayout() {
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
