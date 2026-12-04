import type { RouteObject } from "react-router-dom";
import { AuthGuard } from "../../components/guards/AuthGuard";
import { AccountPage } from "./index";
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
  element: <PageOutlet />,
  children: [
    { path: "login", element: <LoginPage /> },
    { path: "register", element: <AdmissionPage /> },
    {
      element: <AuthGuard />,
      children: [
        { index: true, element: <AccountPage /> },
        { path: "profile", element: <ProfilePage /> },
        { path: "settings", element: <SettingsPage /> },
        { path: "applications", element: <MyApplicationsPage /> },
        { path: "my-teams", element: <MyTeamsPage /> },
        { path: "following", element: <FollowingPage /> },
        { path: "about", element: <AppInfoPage /> },
      ],
    },
  ],
};
