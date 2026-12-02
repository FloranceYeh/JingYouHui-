import { t } from "../../i18n";
import { useQuery } from "@tanstack/react-query";
import { get } from "../../lib/api";
import { useAuth } from "../../lib/store";
import { type Competition, type Page, type Team } from "../../lib/types";
import { EventCard, TeamCard } from "../../components/cards";
import { Empty, ErrorNotice, Go, Icon, Loading } from "../../components/ui";

export function HomePage() {
  const user = useAuth((state) => state.user);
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
      <section className="hero mb-9">
        <div className="max-w-2xl">
          <p className="mb-5 text-sm font-medium">
            {user
              ? t("Discover.welcome", { name: user.name })
              : t("Discover.community")}
          </p>
          <h1 className="text-3xl leading-snug font-semibold tracking-tight sm:text-5xl sm:leading-tight">
            {t("Discover.heroFirst")}
            <br />
            {t("Discover.heroSecond")}
          </h1>
          <p className="mt-5 max-w-md text-sm leading-7 opacity-85">
            {t("Discover.heroDescriptionFirst")}
            <br className="hidden sm:block" />
            {t("Discover.heroDescriptionSecond")}
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Go to="/teams" icon="group_add">
              {t("Discover.findMates")}
            </Go>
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
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {events.data.items.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        ) : (
          !events.error && (
            <Empty title={t("Discover.noEvents")}>
              <Go to="/events/submit" variant="text">
                {t("Discover.submitEvent")}
              </Go>
            </Empty>
          )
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
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {teams.data.items.map((team) => (
              <TeamCard key={team.id} team={team} />
            ))}
          </div>
        ) : (
          !teams.error && (
            <Empty title={t("Discover.noTeams")}>
              <Go to="/teams/create" variant="text">
                {t("Discover.createRecruit")}
              </Go>
            </Empty>
          )
        )}
      </section>
    </>
  );
}
