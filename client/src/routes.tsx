import { Navigate, Outlet, useLocation, useRoutes } from "react-router-dom";
import { useAuth } from "./lib/store";
import { SchoolPage } from "./pages/schools";
import { MainLayout } from "./layouts/MainLayout";
import { PageOutlet } from "./layouts/PageOutlet";
import { HighlightsPage } from "./pages/highlights";
import { HomePage } from "./pages/home";
import { accountRoute } from "./pages/account/routes";
import { adminRoute } from "./pages/admin/routes";
import { eventsRoute } from "./pages/events/routes";
import { messagesRoute } from "./pages/messages/routes";
import { teamsRoute } from "./pages/teams/routes";
import { exchangesRoute } from "./pages/exchanges/routes";
import { usersRoute } from "./pages/users/routes";
import { NotFoundPage } from "./pages/404";

function SchoolGate() {
  const { pathname } = useLocation();
  const token = useAuth((state) => state.token);
  const school = useAuth((state) => state.school);
  if (
    !token &&
    !school &&
    !["/account/login", "/account/register"].includes(
      pathname.replace(/\/$/, ""),
    )
  )
    return <SchoolPage />;
  return <Outlet />;
}
export function AppRoutes() {
  const token = useAuth((state) => state.token);
  return useRoutes([
    {
      path: "/schools",
      element: token ? <Navigate to="/" replace /> : <SchoolPage />,
    },
    {
      element: <SchoolGate />,
      children: [
        {
          element: <MainLayout />,
          children: [
            accountRoute,
            adminRoute,
            {
              element: <PageOutlet />,
              children: [
                { index: true, element: <HomePage /> },
                { path: "highlights", element: <HighlightsPage /> },
                eventsRoute,
                teamsRoute,
                exchangesRoute,
                usersRoute,
                messagesRoute,
                { path: "*", element: <NotFoundPage /> },
              ],
            },
          ],
        },
      ],
    },
  ]);
}
