import type { RouteObject } from "react-router-dom";
import { AuthGuard } from "../../components/guards/AuthGuard";
import { TeamListPage } from "./square";
import { TeamCreatePage } from "./create";
import { TeamDetailPage } from "./detail";
import { TeamApplyPage } from "./apply";
import { TeamManagePage } from "./manage";

export const teamsRoute: RouteObject = {
  path: "teams",
  children: [
    { index: true, element: <TeamListPage /> },
    {
      element: <AuthGuard />,
      children: [{ path: "create", element: <TeamCreatePage /> }],
    },
    {
      path: ":id",
      children: [
        { index: true, element: <TeamDetailPage /> },
        {
          element: <AuthGuard />,
          children: [
            { path: "apply", element: <TeamApplyPage /> },
            { path: "manage", element: <TeamManagePage /> },
          ],
        },
      ],
    },
  ],
};
