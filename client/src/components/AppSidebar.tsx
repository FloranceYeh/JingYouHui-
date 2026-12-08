import { Link, useLocation } from "react-router-dom";
import { t } from "../i18n";
import { isPrimaryRoute } from "../lib/primaryRoutes";
import type { Account } from "../lib/types";
import { PrimaryNavigation } from "./PrimaryNavigation";
import { UserAvatar } from "./UserAvatar";
import { useAuth } from "../lib/store";

export function AppSidebar({
  user,
  unreadCount,
}: {
  user: Account | null;
  unreadCount: number;
}) {
  const { pathname } = useLocation();
  const school = useAuth((state) => state.school);
  return (
    <aside className="sidebar">
      <Link className="brand" to="/" replace={isPrimaryRoute(pathname)}>
        <img
          className="size-11 shrink-0"
          src={import.meta.env.BASE_URL + "app-icon.png"}
          alt=""
        />
        <span>
          {t("App.brand")}
          <small>{school?.name}</small>
        </span>
      </Link>
      <PrimaryNavigation desktop unreadCount={unreadCount} />
      <div className="mt-auto px-6 pb-7">
        {user && (
          <div className="mt-7 flex items-center gap-3">
            <UserAvatar user={user} />
            <div className="selectable-text min-w-0">
              <p className="truncate text-sm font-medium">{user.name}</p>
              <p className="muted mt-1 truncate text-xs">{user.college}</p>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
