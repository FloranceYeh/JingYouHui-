import { matchPath } from "react-router-dom";

export function backFallback(pathname: string, search: string) {
  const eventTeams = matchPath("/events/:id/teams", pathname);
  if (eventTeams?.params.id) {
    return `/events/${encodeURIComponent(eventTeams.params.id)}`;
  }
  if (matchPath("/events/:id", pathname)) return "/events";

  if (matchPath("/teams/create", pathname)) {
    const competitionId = new URLSearchParams(search).get("competitionId");
    return competitionId && /^\d+$/.test(competitionId)
      ? `/events/${competitionId}`
      : "/teams";
  }
  const team =
    matchPath("/teams/:id/apply", pathname) ??
    matchPath("/teams/:id/manage", pathname);
  if (team?.params.id) return `/teams/${encodeURIComponent(team.params.id)}`;
  if (matchPath("/teams/:id", pathname)) return "/teams";

  if (matchPath("/exchanges/:id", pathname)) return "/exchanges";

  if (matchPath("/account/register", pathname)) return "/account/login";
  if (
    [
      "profile",
      "settings",
      "my-teams",
      "applications",
      "following",
      "about",
    ].some((page) => matchPath(`/account/${page}`, pathname))
  ) {
    return "/account";
  }
  if (
    [
      "dashboard",
      "admissions",
      "competitions",
      "recruits",
      "teams",
      "users",
    ].some((page) => matchPath(`/admin/${page}`, pathname))
  ) {
    return "/admin";
  }
  if (matchPath("/admin/competitions/:id/edit", pathname))
    return "/admin/competitions";
  return "/";
}
