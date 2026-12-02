import { useRoutes } from "react-router-dom";
import { MainLayout } from "./layouts/MainLayout";
import { HomePage } from "./pages/home";
import { accountRoute } from "./pages/account/routes";
import { adminRoute } from "./pages/admin/routes";
import { eventsRoute } from "./pages/events/routes";
import { messagesRoute } from "./pages/messages/routes";
import { teamsRoute } from "./pages/teams/routes";
import { usersRoute } from "./pages/users/routes";
import { NotFoundPage } from "./pages/404";

export function AppRoutes() {
  return useRoutes([
    {
      element: <MainLayout />,
      children: [
        { index: true, element: <HomePage /> },
        accountRoute,
        eventsRoute,
        teamsRoute,
        usersRoute,
        messagesRoute,
        adminRoute,
        { path: "*", element: <NotFoundPage /> },
      ],
    },
  ]);
}
