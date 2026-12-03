import { t } from "../i18n";
import { useAuth } from "../lib/store";
import { canManage, type AdminPermission } from "../lib/types";
import { Empty } from "../components/ui";
import { useLocation } from "react-router-dom";
import { PageOutlet } from "./PageOutlet";
import { SectionNavigation } from "../components/SectionNavigation";

export function AdminLayout() {
  const user = useAuth((state) => state.user);
  const { pathname } = useLocation();
  const sections: {
    to: string;
    label: string;
    permissions: AdminPermission[];
  }[] = [
    { to: "/admin/dashboard", label: t("App.overview"), permissions: [] },
    {
      to: "/admin/competitions",
      label: t("App.reviewEvents"),
      permissions: ["COMPETITION_REVIEW", "COMPETITION_EDIT"],
    },
    {
      to: "/admin/admissions",
      label: t("Admission.reviewTitle"),
      permissions: ["ADMISSIONS"],
    },
    {
      to: "/admin/recruits",
      label: t("App.reviewRecruits"),
      permissions: ["RECRUITS"],
    },
    { to: "/admin/teams", label: t("Admin.teams"), permissions: ["TEAMS"] },
    {
      to: "/admin/users",
      label: t("Admin.users"),
      permissions: ["USER_PROFILE", "USER_ACCESS"],
    },
  ];
  const items = sections.filter(
    (item) => !item.permissions.length || canManage(user, ...item.permissions),
  );
  const section = sections.find(
    (item) => pathname === item.to || pathname.startsWith(item.to + "/"),
  );
  const allowed =
    (!section || items.includes(section)) &&
    (!pathname.endsWith("/edit") || canManage(user, "COMPETITION_EDIT"));
  return (
    <>
      <SectionNavigation label={t("App.adminNavigation")} items={items} />
      {allowed ? <PageOutlet /> : <Empty title={t("App.adminRequired")} />}
    </>
  );
}
