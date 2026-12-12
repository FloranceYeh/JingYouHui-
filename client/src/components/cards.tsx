import { t } from "../i18n";
import { useLinkClickHandler } from "react-router-dom";
import { M3eCard } from "@m3e/react/card";
import {
  date,
  eventTypes,
  hasPublicRecruitment,
  levels,
  type Competition,
  type Team,
} from "../lib/types";
import { Icon, Status, Tags } from "./ui";
import { UserAvatar } from "./UserAvatar";
import { EventPoster } from "./EventPoster";
import { CardComments } from "./CardComments";

export function EventCard({ event }: { event: Competition }) {
  const closed = new Date(event.signEnd) <= new Date();
  const href = "/events/" + event.id;
  const openEvent = useLinkClickHandler<HTMLElement>(href);
  return (
    <div className="flex h-full min-w-0 flex-col gap-2">
      <M3eCard
        variant="outlined"
        className="h-full min-w-0"
        href={href}
        role="link"
        aria-label={event.name}
        onClickCapture={openEvent}
      >
        <div
          slot="content"
          className="flex h-full flex-col gap-(--content-gap)"
        >
          <EventPoster event={event} thumbnail />
          <span className="eyebrow">
            {t(levels[event.level])} ·{" "}
            {t(eventTypes[event.type as keyof typeof eventTypes] ?? event.type)}
          </span>
          <h3 className="card-title">{event.name}</h3>
          <p className="muted selectable-text line-clamp-2 text-sm leading-6">
            {event.organizer}
          </p>
          <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant pt-(--content-gap)">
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
      </M3eCard>
      {event.status === "APPROVED" && (
        <CardComments target="competitions" id={event.id} name={event.name} />
      )}
    </div>
  );
}

export function TeamCard({
  team,
  mine = false,
}: {
  team: Team;
  mine?: boolean;
}) {
  const href = "/teams/" + team.id;
  const openTeam = useLinkClickHandler<HTMLElement>(href);
  return (
    <div className="flex h-full min-w-0 flex-col gap-2">
      <M3eCard
        variant="outlined"
        className="h-full min-w-0"
        href={href}
        role="link"
        aria-label={team.name}
        onClickCapture={openTeam}
      >
        <div slot="content" className="flex flex-col gap-(--content-gap)">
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
          <h3 className="card-title">{team.name}</h3>
          <p className="muted selectable-text line-clamp-2 text-sm leading-6">
            {team.description}
          </p>
          <Tags values={team.needSkills} />
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant pt-(--content-gap) text-sm">
            <span className="flex min-w-0 items-center gap-2">
              <UserAvatar user={team.leader} />
              <span className="selectable-text min-w-0">
                {team.leader.name}
              </span>
            </span>
            <span className="muted">
              {t("cards.members", {
                current: team.members.length,
                max: team.maxMember,
              })}
            </span>
          </div>
        </div>
      </M3eCard>
      {hasPublicRecruitment(team) && (
        <CardComments target="teams" id={team.id} name={team.name} />
      )}
    </div>
  );
}
