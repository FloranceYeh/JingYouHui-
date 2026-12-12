import { t } from "../../i18n";
import { useQuery } from "@tanstack/react-query";
import { get } from "../../lib/api";
import { useAuth } from "../../lib/store";
import { type Competition, type Page, type Team } from "../../lib/types";
import { EventCard, TeamCard } from "../../components/cards";
import {
  Empty,
  ErrorNotice,
  Go,
  Icon,
  Loading,
  PageTitle,
} from "../../components/ui";

export function HomePage() {
  const user = useAuth((state) => state.user);
  const school = useAuth((state) => state.school);
  const events = useQuery({
    queryKey: ["events", "home"],
    queryFn: () => get<Page<Competition>>("/competitions", { pageSize: 3 }),
  });
  const teams = useQuery({
    queryKey: ["teams", "home"],
    queryFn: () => get<Page<Team>>("/teams", { pageSize: 3 }),
  });
  return (
    <>
      <PageTitle title={t("App.home")} />
      <section className="hero mb-9">
        <div className="max-w-2xl">
          <p className="mb-5 text-sm font-medium">
            {user
              ? t("Discover.welcome", {
                  name: user.name,
                  school: school?.name ?? "",
                })
              : t("Discover.community", { school: school?.name ?? "" })}
          </p>
          <h2 className="text-3xl leading-snug font-semibold tracking-tight sm:text-5xl sm:leading-tight">
            {t("Discover.heroFirst")}
            <br />
            {t("Discover.heroSecond")}
          </h2>
          <div className="mt-7 flex flex-wrap gap-3">
            <Go to="/exchanges" icon="forum" variant="outlined">
              {t("Exchange.title")}
            </Go>
            <Go to="/teams" icon="group_add">
              {t("Discover.findMates")}
            </Go>
            <div className="lg:hidden">
              <Go to="/highlights" variant="outlined" icon="leaderboard">
                {t("Highlights.title")}
              </Go>
            </div>
            <Go to="/events" variant="outlined" icon="explore">
              {t("Discover.browseEvents")}
            </Go>
          </div>
        </div>
        <div className="hero-summary">
          <Icon name="emoji_events" />
          <span className="text-4xl font-semibold tabular-nums">
            {events.data?.total ?? "—"}
          </span>
          <span className="text-sm">{t("Discover.eventCountSuffix")}</span>
          <span className="mt-4 text-3xl font-semibold tabular-nums">
            {teams.data?.total ?? "—"}
          </span>
          <span className="text-sm">{t("Discover.teamCountSuffix")}</span>
        </div>
      </section>
      <section className="mb-9">
        <div className="section-title">
          <h2>{t("Discover.featuredEvents")}</h2>
          <Go to="/events" variant="text">
            {t("Discover.allEvents")}{" "}
            <Icon name="arrow_forward" slot="trailing-icon" />
          </Go>
        </div>
        <ErrorNotice error={events.error} />
        {events.isPending ? (
          <Loading />
        ) : events.data?.items.length ? (
          <div className="grid gap-(--content-gap) md:grid-cols-2 xl:grid-cols-3">
            {events.data.items.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        ) : (
          !events.error && <Empty title={t("Discover.noEvents")} />
        )}
      </section>
      <section>
        <div className="section-title">
          <h2>{t("Discover.teamSection")}</h2>
          <Go to="/teams" variant="text">
            {t("Discover.teamSquare")}{" "}
            <Icon name="arrow_forward" slot="trailing-icon" />
          </Go>
        </div>
        <ErrorNotice error={teams.error} />
        {teams.isPending ? (
          <Loading />
        ) : teams.data?.items.length ? (
          <div className="grid gap-(--content-gap) md:grid-cols-2 xl:grid-cols-3">
            {teams.data.items.map((team) => (
              <TeamCard key={team.id} team={team} />
            ))}
          </div>
        ) : (
          !teams.error && <Empty title={t("Discover.noTeams")} />
        )}
      </section>
    </>
  );
}
