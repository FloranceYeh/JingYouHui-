import { Outlet, useParams, type RouteObject } from "react-router-dom";
import { AuthGuard } from "../../components/guards/AuthGuard";
import { useAuth } from "../../lib/store";
import { RoomList, CreateRoom } from "./RoomForms";
import { RoomDetail } from "./RoomDetail";

function ScopedExchange() {
  const key = useAuth((state) =>
    [state.school?.id, state.user?.id, state.user?.role, state.token].join("/"),
  );
  const { id } = useParams();
  return <Outlet key={key + "/" + (id ?? "")} />;
}
export const exchangesRoute: RouteObject = {
  path: "exchanges",
  element: <ScopedExchange />,
  children: [
    { index: true, element: <RoomList /> },
    {
      element: <AuthGuard />,
      children: [{ path: "create", element: <CreateRoom /> }],
    },
    { path: ":id", element: <RoomDetail /> },
  ],
};
