import { t } from "../../../i18n";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { get } from "../../../lib/api";
import { date, eventTypes, levels, type Competition } from "../../../lib/types";
import {
  ErrorNotice,
  Go,
  Loading,
  PageTitle,
  Panel,
} from "../../../components/ui";

export function EventDetailPage() {
  const { id } = useParams();
  const result = useQuery({
    queryKey: ["event", id],
    queryFn: () => get<Competition>("/competitions/" + id),
  });
  if (result.isPending) return <Loading />;
  if (!result.data) return <ErrorNotice error={result.error} />;
  const event = result.data;
  const closed = new Date(event.signEnd) <= new Date();
  return (
    <>
      <Go to="/events" variant="text" icon="arrow_back">
        {t("Discover.eventsTitle")}
      </Go>
      <div className="mt-4 max-w-4xl">
        <p className="eyebrow mb-3">
          {t(levels[event.level])} ·{" "}
          {t(eventTypes[event.type as keyof typeof eventTypes] ?? event.type)}
        </p>
        <PageTitle title={event.name} description={event.organizer} selectable />
        <Panel>
          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <p className="muted text-sm">{t("Discover.signEnd")}</p>
              <p className="mt-2 text-xl">{date(event.signEnd)}</p>
            </div>
            <div>
              <p className="muted text-sm">{t("Discover.contestStart")}</p>
              <p className="mt-2 text-xl">{date(event.contestStart)}</p>
            </div>
          </div>
        </Panel>
        <section className="prose-content my-8">
          <h2>{t("Discover.eventDescription")}</h2>
          <p>{event.description}</p>
        </section>
        <div className="flex flex-wrap gap-3">
          {!closed && (
            <Go to={"/teams/create?competitionId=" + id} icon="add">
              {t("Discover.createEventTeam")}
            </Go>
          )}
          <Go to={"/events/" + id + "/teams"} variant="tonal" icon="groups">
            {t("Discover.viewEventTeams")}
          </Go>
          {closed && (
            <span className="muted self-center">
              {t("Discover.eventClosed")}
            </span>
          )}
        </div>
      </div>
    </>
  );
}
