import { matchPath, useLocation } from "react-router-dom";
import { Empty } from "../components/ui";
import { t } from "../i18n";
import { useAuth } from "../lib/store";
import { canManage } from "../lib/types";
import { adminSections } from "../pages/admin/sections";
import { PageOutlet } from "./PageOutlet";

export function AdminLayout() {
  const user = useAuth((state) => state.user);
  const { pathname } = useLocation();
  const section = adminSections.find(({ to }) =>
    matchPath({ path: to, end: false }, pathname),
  );
  const allowed =
    (!section?.permissions.length || canManage(user, ...section.permissions)) &&
    (!matchPath("/admin/competitions/:id/edit", pathname) ||
      canManage(user, "COMPETITION_EDIT"));
  return allowed ? <PageOutlet /> : <Empty title={t("App.adminRequired")} />;
}
