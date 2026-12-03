import { Navigate, type RouteObject } from "react-router-dom";
import { AuthGuard } from "../../components/guards/AuthGuard";
import { AccountLayout } from "../../layouts/AccountLayout";
import { PageOutlet } from "../../layouts/PageOutlet";
import { LoginPage } from "./login";
import { AdmissionPage } from "./register";
import { ProfilePage } from "./profile";
import { SettingsPage } from "./settings";
import { MyApplicationsPage } from "./applications";
import { MyTeamsPage } from "./my-teams";
import { FollowingPage } from "./following";
import { AppInfoPage } from "./about";

export const accountRoute: RouteObject = {
  path: "account",
  children: [
    {
      element: <PageOutlet />,
      children: [
        { path: "login", element: <LoginPage /> },
        { path: "register", element: <AdmissionPage /> },
        {
          element: <AuthGuard />,
          children: [{ path: "about", element: <AppInfoPage /> }],
        },
      ],
    },
    {
      element: <AuthGuard />,
      children: [
        {
          element: <AccountLayout />,
          children: [
            { index: true, element: <Navigate to="profile" replace /> },
            { path: "profile", element: <ProfilePage /> },
            { path: "settings", element: <SettingsPage /> },
            { path: "applications", element: <MyApplicationsPage /> },
            { path: "my-teams", element: <MyTeamsPage /> },
            { path: "following", element: <FollowingPage /> },
          ],
        },
      ],
    },
  ],
};
