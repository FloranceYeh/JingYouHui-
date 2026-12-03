import { t } from "../i18n";
import { Link } from "react-router-dom";
import { M3eCard } from "@m3e/react/card";
import {
  date,
  eventTypes,
  levels,
  type Competition,
  type Team,
} from "../lib/types";
import { Go, Icon, Status, Tags } from "./ui";
import { UserAvatar } from "./UserAvatar";
import { EventPoster } from "./EventPoster";

export function EventCard({ event }: { event: Competition }) {
  const closed = new Date(event.signEnd) <= new Date();
  return (
    <M3eCard variant="outlined" className="h-full min-w-0">
      <div slot="content" className="flex h-full flex-col gap-4">
        <EventPoster event={event} thumbnail />
        <div className="flex items-center justify-between gap-2">
          <span className="eyebrow">
            {t(levels[event.level])} ·{" "}
            {t(eventTypes[event.type as keyof typeof eventTypes] ?? event.type)}
          </span>
          <Icon
            name={
              event.type === "PROGRAMMING"
                ? "terminal"
                : event.type === "INNOVATION"
                  ? "lightbulb"
                  : "emoji_events"
            }
          />
        </div>
        <Link className="card-title" to={"/events/" + event.id}>
          {event.name}
        </Link>
        <p className="muted selectable-text line-clamp-2 text-sm leading-6">
          {event.organizer}
        </p>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant pt-4">
          <span className="muted flex items-center gap-2 text-sm">
            <Icon name="calendar_month" />
            {t("cards.deadline", { date: date(event.signEnd) })}
          </span>
          <span
            className={
              closed ? "muted text-xs" : "text-primary text-xs font-medium"
            }
          >
            {closed ? t("cards.closed") : t("cards.open")}
          </span>
        </div>
      </div>
      <div slot="actions">
        <Go to={"/events/" + event.id} variant="text">
          {t("cards.viewEvent")}
        </Go>
      </div>
    </M3eCard>
  );
}

export function TeamCard({
  team,
  mine = false,
}: {
  team: Team;
  mine?: boolean;
}) {
  return (
    <M3eCard variant="outlined" className="h-full min-w-0">
      <div slot="content" className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <span className="eyebrow truncate">{team.competition.name}</span>
          <Status
            value={
              mine && team.recruit?.reviewStatus !== "APPROVED"
                ? (team.recruit?.reviewStatus ?? "PENDING")
                : team.status
            }
          />
        </div>
        <Link className="card-title" to={"/teams/" + team.id}>
          {team.name}
        </Link>
        <p className="muted selectable-text line-clamp-2 text-sm leading-6">
          {team.description}
        </p>
        <Tags values={team.needSkills} />
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant pt-4 text-sm">
          <span className="flex min-w-0 items-center gap-2">
            <UserAvatar user={team.leader} />
            <span className="selectable-text min-w-0">{team.leader.name}</span>
          </span>
          <span className="muted">
            {t("cards.members", {
              current: team.members.length,
              max: team.maxMember,
            })}
          </span>
        </div>
      </div>
      <div slot="actions">
        <Go to={"/teams/" + team.id} variant="text">
          {t("cards.viewTeam")}
        </Go>
      </div>
    </M3eCard>
  );
}
