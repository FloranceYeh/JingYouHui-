import { matchPath } from "react-router-dom";

export const primaryDestinations = [
  { path: "/", label: "App.home", icon: "explore" },
  { path: "/events", label: "App.events", icon: "emoji_events" },
  {
    path: "/exchanges",
    label: "Exchange.title",
    icon: "podcasts",
    desktopOnly: true,
  },
  { path: "/teams", label: "App.teams", icon: "groups" },
  {
    path: "/highlights",
    label: "Highlights.title",
    icon: "leaderboard",
    desktopOnly: true,
  },
  {
    path: "/messages",
    label: "App.messages",
    icon: "notifications",
    requiresLogin: true,
  },
  {
    path: "/account",
    label: "App.mine",
    icon: "person",
    requiresLogin: true,
  },
];

export function isPrimaryRoute(pathname: string) {
  return primaryDestinations.some(({ path }) => matchPath(path, pathname));
}
