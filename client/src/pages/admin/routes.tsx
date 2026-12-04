import { Navigate, type RouteObject } from "react-router-dom";
import { AuthGuard } from "../../components/guards/AuthGuard";
import { AdminLayout } from "../../layouts/AdminLayout";
import { AdminPage } from "./index";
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
        { index: true, element: <AdminPage /> },
        { path: "dashboard", element: <Navigate to="/admin" replace /> },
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
