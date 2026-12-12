import { CommentThread } from "../../../components/CardComments";
import { t } from "../../../i18n";
import { useQuery } from "@tanstack/react-query";
import { useParams, useSearchParams } from "react-router-dom";
import { useEffect } from "react";
import { useAuth } from "../../../lib/store";
import { api, get, queryClient } from "../../../lib/api";
import { EventPoster } from "../../../components/EventPoster";
import { EventFollowButton } from "../../../components/EventFollowButton";
import { date, eventTypes, levels, type Competition } from "../../../lib/types";
import {
  ErrorNotice,
  Go,
  Icon,
  Loading,
  PageTitle,
  Panel,
} from "../../../components/ui";

export function EventDetailPage() {
  const { id } = useParams();
  const viewer = useAuth((s) => s.user);
  const [search] = useSearchParams();
  const campus = search.get("scope") === "campus";
  const school = useAuth((s) =>
    campus ? (s.user?.schoolId ?? s.school?.id) : s.school?.id,
  );
  const homeSchool = !viewer || school === viewer.schoolId;
  const result = useQuery({
    queryKey: ["event", school, viewer?.id, id],
    queryFn: () =>
      get<Competition>("/competitions/" + id, {
        scope: campus ? "campus" : undefined,
      }),
  });
  const viewedId =
    result.data?.status === "APPROVED" ? result.data.id : undefined;
  useEffect(() => {
    if (viewer && viewedId && homeSchool)
      void api
        .post("/highlights/events/" + viewedId + "/view")
        .then(() =>
          queryClient.invalidateQueries({
            queryKey: ["highlights", school, "events"],
          }),
        )
        .catch(() => undefined);
  }, [viewer?.id, viewedId, school, homeSchool]);
  if (result.isPending) return <Loading />;
  if (!result.data) return <ErrorNotice error={result.error} />;
  const event = result.data;
  const closed = new Date(event.signEnd) <= new Date();
  return (
    <div className="detail-page max-w-4xl">
      <PageTitle title={t("Discover.eventInfoTitle")} />
      <Panel className="detail-card" variant="filled">
        <h2 className="selectable-text mb-4 text-2xl leading-snug font-semibold wrap-anywhere sm:text-3xl">
          {event.name}
        </h2>
        <EventPoster event={event} />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <div className="brand-mark">
              <Icon name="emoji_events" />
            </div>
            <div className="min-w-0">
              <p className="eyebrow">
                {t(levels[event.level])} ·{" "}
                {t(
                  eventTypes[event.type as keyof typeof eventTypes] ??
                    event.type,
                )}
              </p>
              <p className="selectable-text mt-1 font-semibold">
                {event.organizer}
              </p>
            </div>
          </div>
          <span className={`status ${closed ? "" : "status-good"}`}>
            {t(closed ? "Discover.eventClosed" : "cards.open")}
          </span>
        </div>
        <dl className="border-outline-variant mt-4 grid gap-4 border-t pt-4 sm:grid-cols-2">
          <div>
            <dt className="muted text-sm">{t("Discover.signEnd")}</dt>
            <dd className="selectable-text mt-1 text-xl font-semibold">
              <time dateTime={event.signEnd}>{date(event.signEnd)}</time>
            </dd>
          </div>
          <div>
            <dt className="muted text-sm">{t("Discover.contestStart")}</dt>
            <dd className="selectable-text mt-1 text-xl font-semibold">
              <time dateTime={event.contestStart}>
                {date(event.contestStart)}
              </time>
            </dd>
          </div>
        </dl>
        <div className="mt-5 flex items-center gap-2">
          <EventFollowButton event={event} campus={campus} />
          <Go to={"/events/" + id + "/teams"} icon="groups">
            {t("Discover.viewEventTeams")}
          </Go>
        </div>
      </Panel>
      <Panel className="detail-card">
        <section>
          <h2 className="detail-heading">{t("Discover.eventDescription")}</h2>
          <p className="detail-copy selectable-text">{event.description}</p>
        </section>
      </Panel>
      {event.status === "APPROVED" && (
        <Panel className="detail-card">
          <h2 className="detail-heading">{t("Comments.title")}</h2>
          <CommentThread target="competitions" id={event.id} />
        </Panel>
      )}
    </div>
  );
}
