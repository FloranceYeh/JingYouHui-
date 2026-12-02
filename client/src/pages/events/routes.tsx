import type { RouteObject } from "react-router-dom";
import { AuthGuard } from "../../components/guards/AuthGuard";
import { EventListPage } from "./list";
import { EventSubmitPage } from "./submit";
import { EventDetailPage } from "./detail";
import { EventTeamsPage } from "./teams";

export const eventsRoute: RouteObject = {
  path: "events",
  children: [
    { index: true, element: <EventListPage /> },
    {
      element: <AuthGuard />,
      children: [{ path: "submit", element: <EventSubmitPage /> }],
    },
    {
      path: ":id",
      children: [
        { index: true, element: <EventDetailPage /> },
        { path: "teams", element: <EventTeamsPage /> },
      ],
    },
  ],
};
