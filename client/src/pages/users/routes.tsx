import type { RouteObject } from "react-router-dom";
import { PublicUserPage } from "./detail";

export const usersRoute: RouteObject = {
  path: "users",
  children: [{ path: ":userId", element: <PublicUserPage /> }],
};
