import { t } from "../../i18n";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../lib/store";
import { Empty } from "../ui";

export function AuthGuard({ admin = false }: { admin?: boolean }) {
  const user = useAuth((state) => state.user);
  const location = useLocation();
  if (!user)
    return (
      <Navigate
        to="/account/login"
        state={{ from: location.pathname + location.search }}
        replace
      />
    );
  if (admin && user.role === "STUDENT")
    return <Empty title={t("App.adminRequired")} />;
  return <Outlet />;
}
