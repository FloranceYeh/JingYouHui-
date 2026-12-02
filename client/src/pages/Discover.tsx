import { t } from "../i18n";
import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { get } from "../lib/api";
import { useAuth } from "../lib/store";
import {
  date,
  eventTypes,
  levels,
  type Competition,
  type Page,
  type Team,
} from "../lib/types";
import { EventCard, TeamCard } from "../components/cards";
import {
  Empty,
  ErrorNotice,
  Field,
  Go,
  Icon,
  Loading,
  Pager,
  PageTitle,
  Panel,
  SelectField,
} from "../components/ui";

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

export function EventListPage() {
  const [search, setSearch] = useSearchParams();
  const page = Number(search.get("page") || 1);
  const keyword = search.get("keyword") || "";
  const level = search.get("level") || "";
  const type = search.get("type") || "";
  const params = {
    page,
    keyword: keyword || undefined,
    level: level || undefined,
    type: type || undefined,
  };
  const result = useQuery({
    queryKey: ["events", params],
    queryFn: () => get<Page<Competition>>("/competitions", params),
    placeholderData: keepPreviousData,
  });
  function update(key: string, value: string) {
    const next = new URLSearchParams(search);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "page") next.delete("page");
    setSearch(next, { replace: true });
  }
  return (
    <>
      <PageTitle
        title={t("Discover.eventsTitle")}
        description={t("Discover.eventsDescription")}
        action={
          <Go to="/events/submit" icon="add">
            {t("Discover.submitEvent")}
          </Go>
        }
      />
      <form
        className="mb-6 grid items-start gap-4 sm:grid-cols-[2fr_1fr_1fr]"
        onSubmit={(event) => event.preventDefault()}
      >
        <Field
          label={t("Discover.searchEvents")}
          type="search"
          value={keyword}
          onChange={(event) => update("keyword", event.target.value)}
        />
        <SelectField
          label={t("Discover.level")}
          value={level}
          onChange={(value) => update("level", value)}
          options={[
            { value: "", label: t("Discover.allLevels") },
            ...Object.entries(levels).map(([value, label]) => ({
              value,
              label: t(label),
            })),
          ]}
        />
        <SelectField
          label={t("Discover.type")}
          value={type}
          onChange={(value) => update("type", value)}
          options={[
            { value: "", label: t("Discover.allTypes") },
            ...Object.entries(eventTypes).map(([value, label]) => ({
              value,
              label: t(label),
            })),
          ]}
        />
      </form>
      <ErrorNotice error={result.error} />
      {result.isPending ? (
        <Loading />
      ) : result.data?.items.length ? (
        <>
          <p className="muted mb-4 text-sm">
            {t("Discover.eventTotal", { count: result.data.total })}
          </p>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {result.data.items.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
          <Pager
            page={page}
            total={result.data.total}
            pageSize={12}
            setPage={(value) => update("page", String(value))}
            disabled={result.isPlaceholderData}
          />
        </>
      ) : (
        !result.error && (
          <Empty title={t("Discover.noMatchingEvents")}>
            {t("Discover.noMatchingEventsHint")}
          </Empty>
        )
      )}
    </>
  );
}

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
        <PageTitle title={event.name} description={event.organizer} />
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

export function TeamListPage() {
  const { id } = useParams();
  const [keyword, setKeyword] = useState("");
  const [skill, setSkill] = useState("");
  const [major, setMajor] = useState("");
  const [page, setPage] = useState(1);
  const params = {
    page,
    competitionId: id ? Number(id) : undefined,
    keyword: keyword || undefined,
    skill: skill || undefined,
    major: major || undefined,
  };
  const result = useQuery({
    queryKey: ["teams", params],
    queryFn: () => get<Page<Team>>("/teams", params),
    placeholderData: keepPreviousData,
  });
  return (
    <>
      <PageTitle
        title={id ? t("Discover.eventTeamsTitle") : t("Discover.teamSquare")}
        description={t("Discover.teamsDescription")}
        action={
          <Go
            to={id ? "/teams/create?competitionId=" + id : "/teams/create"}
            icon="add"
          >
            {t("Discover.createTeam")}
          </Go>
        }
      />
      {id && (
        <Link className="text-primary mb-4 inline-block" to={"/events/" + id}>
          {t("Discover.backEvent")}
        </Link>
      )}
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Field
          label={t("Discover.searchTeams")}
          type="search"
          value={keyword}
          onChange={(event) => {
            setKeyword(event.target.value);
            setPage(1);
          }}
        />
        <Field
          label={t("Discover.major")}
          value={major}
          onChange={(event) => {
            setMajor(event.target.value);
            setPage(1);
          }}
          hint={t("Discover.majorHint")}
        />
        <Field
          label={t("Discover.skills")}
          value={skill}
          onChange={(event) => {
            setSkill(event.target.value);
            setPage(1);
          }}
          hint={t("Discover.skillsHint")}
        />
      </div>
      <ErrorNotice error={result.error} />
      {result.isPending ? (
        <Loading />
      ) : result.data?.items.length ? (
        <>
          <p className="muted mb-4 text-sm">
            {t("Discover.recruitTotal", { count: result.data.total })}
          </p>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {result.data.items.map((team) => (
              <TeamCard key={team.id} team={team} />
            ))}
          </div>
          <Pager
            page={page}
            total={result.data.total}
            pageSize={12}
            setPage={setPage}
            disabled={result.isPlaceholderData}
          />
        </>
      ) : (
        !result.error && (
          <Empty title={t("Discover.noMatchingTeams")} icon="groups">
            {t("Discover.noMatchingTeamsHint")}
          </Empty>
        )
      )}
    </>
  );
}
