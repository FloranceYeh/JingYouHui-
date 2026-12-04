import type { AdminPermission } from "../../lib/types";

export const adminSections: {
  to: string;
  label: string;
  icon: string;
  permissions: AdminPermission[];
  pending?: { permission: AdminPermission; label: string };
}[] = [
  {
    to: "/admin/competitions",
    label: "App.reviewEvents",
    icon: "emoji_events",
    permissions: ["COMPETITION_REVIEW", "COMPETITION_EDIT"],
    pending: { permission: "COMPETITION_REVIEW", label: "Admin.pendingEvents" },
  },
  {
    to: "/admin/admissions",
    label: "Admission.reviewTitle",
    icon: "how_to_reg",
    permissions: ["ADMISSIONS"],
    pending: { permission: "ADMISSIONS", label: "Admission.pendingCount" },
  },
  {
    to: "/admin/recruits",
    label: "App.reviewRecruits",
    icon: "campaign",
    permissions: ["RECRUITS"],
    pending: { permission: "RECRUITS", label: "Admin.pendingRecruits" },
  },
  {
    to: "/admin/teams",
    label: "Admin.teams",
    icon: "groups",
    permissions: ["TEAMS"],
  },
  {
    to: "/admin/users",
    label: "Admin.users",
    icon: "manage_accounts",
    permissions: ["USER_PROFILE", "USER_ACCESS"],
  },
];
