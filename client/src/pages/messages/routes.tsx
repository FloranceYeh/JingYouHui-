import type { RouteObject } from "react-router-dom";
import { AuthGuard } from "../../components/guards/AuthGuard";
import { MessagesPage } from ".";

export const messagesRoute: RouteObject = {
  path: "messages",
  element: <AuthGuard />,
  children: [{ index: true, element: <MessagesPage /> }],
};
