import { useQuery, useIsMutating } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router-dom";
import { M3eButton } from "@m3e/react/button";
import {
  M3eMenu,
  M3eMenuItem,
  M3eMenuItemRadio,
  M3eMenuTrigger,
} from "@m3e/react/menu";
import { get, queryClient } from "../lib/api";
import { useAuth } from "../lib/store";
import type { School } from "../lib/types";
import { t } from "../i18n";
import { Icon } from "./ui";

export function SchoolMenu() {
  const school = useAuth((state) => state.school);
  const schools = useQuery({
    queryKey: ["schools"],
    queryFn: () => get<School[]>("/schools"),
  });
  const hasPendingWrites = useIsMutating() > 0;
  const navigate = useNavigate();
  const { pathname } = useLocation();
  function switchTo(next: School) {
    if (school?.id === next.id || queryClient.isMutating() > 0) return;
    queryClient.removeQueries({
      predicate: (query) =>
        !["me", "unread", "schools"].includes(String(query.queryKey[0])),
    });
    useAuth.getState().selectSchool(next);
    // Leave detail and edit screens whose resource belongs to the previous school.
    const section = pathname.match(
      /^\/admin\/(admissions|competitions|teams|recruits|users)(?:\/|$)/,
    );
    const list = pathname.match(/^\/(events|teams)(?:\/|$)/);
    void navigate(
      section
        ? "/admin/" + section[1]
        : list
          ? "/" + list[1]
          : pathname.startsWith("/admin")
            ? "/admin/dashboard"
            : "/",
      { replace: true },
    );
  }
  return (
    <>
      <M3eButton
        variant="text"
        aria-label={t("School.switchCampus", { school: school?.name ?? "" })}
      >
        <Icon name="school" slot="icon" />
        <M3eMenuTrigger htmlFor="topbar-campus-menu">
          <span className="block max-w-24 truncate sm:max-w-48">
            {school?.name}
          </span>
        </M3eMenuTrigger>
      </M3eButton>
      <M3eMenu id="topbar-campus-menu" aria-label={t("School.change")}>
        {schools.data?.map((item) => (
          <M3eMenuItemRadio
            key={item.id}
            checked={item.id === school?.id}
            disabled={item.id !== school?.id && hasPendingWrites}
            onClick={() => switchTo(item)}
          >
            {item.name}
          </M3eMenuItemRadio>
        ))}
        {schools.isError && (
          <M3eMenuItem onClick={() => void schools.refetch()}>
            {t("School.retry")}
          </M3eMenuItem>
        )}
      </M3eMenu>
    </>
  );
}
