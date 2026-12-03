import { Navigate, type RouteObject } from "react-router-dom";
import { AuthGuard } from "../../components/guards/AuthGuard";
import { AdminLayout } from "../../layouts/AdminLayout";
import { AdminDashboard } from "./dashboard";
import { AdmissionReviewPage } from "./admissions";
import { CompetitionReviewPage } from "./competitions";
import { RecruitReviewPage } from "./recruits";
import { AdminTeamsPage } from "./teams";
import { AdminUsersPage } from "./users";
import { EditEventPage } from "./competitions/edit";

export const adminRoute: RouteObject = {
  path: "admin",
  element: <AuthGuard admin />,
  children: [
    {
      element: <AdminLayout />,
      children: [
        { index: true, element: <Navigate to="dashboard" replace /> },
        { path: "dashboard", element: <AdminDashboard /> },
        { path: "admissions", element: <AdmissionReviewPage /> },
        { path: "competitions", element: <CompetitionReviewPage /> },
        { path: "competitions/:id/edit", element: <EditEventPage /> },
        { path: "teams", element: <AdminTeamsPage /> },
        { path: "users", element: <AdminUsersPage /> },
        { path: "recruits", element: <RecruitReviewPage /> },
      ],
    },
  ],
};
