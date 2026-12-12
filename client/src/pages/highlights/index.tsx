import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { M3eButton } from "@m3e/react/button";
import {
  Empty,
  ErrorNotice,
  Field,
  Icon,
  Loading,
  Pager,
  PageTitle,
  Panel,
} from "../../components/ui";
import { EventPoster } from "../../components/EventPoster";
import { UserAvatar } from "../../components/UserAvatar";
import { get } from "../../lib/api";
import { useAuth } from "../../lib/store";
import {
  eventTypes,
  levels,
  type Competition,
  type Page,
  type PublicUser,
} from "../../lib/types";
import { t } from "../../i18n";

type Person = PublicUser & { popularity: number };
type RankedEvent = Pick<
  Competition,
  "id" | "name" | "type" | "level" | "poster"
> & {
  closed: boolean;
  heat: number;
  recruitingTeams: number;
  applicants: number;
};
const boards = ["people", "recent", "history"] as const;
const windows = ["7d", "14d", "1m", "2m"] as const;
function options(values: Record<string, string>, all: string) {
  return [
    { value: "", label: t(all) },
    ...Object.entries(values).map(([value, key]) => ({ value, label: t(key) })),
  ];
}

function RankingFilter({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="muted text-sm">{label}</span>
      <select
        className="min-h-11 w-full rounded-lg border border-outline-variant bg-surface px-3 text-on-surface focus:border-primary"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function HighlightsPage() {
  const [search, setSearch] = useSearchParams();
  const school = useAuth((s) => s.user?.schoolId ?? s.school?.id);
  const campusSuffix = useAuth((s) =>
    s.user?.role === "SUPER_ADMIN" && s.user.schoolId !== s.school?.id
      ? "?scope=campus"
      : "",
  );
  const board = boards.find((b) => b === search.get("board")) ?? "people";
  const page = Math.max(1, Number(search.get("page")) || 1);
  const keyword = search.get("keyword") || "";
  const level = search.get("level") || "";
  const type = search.get("type") || "";
  const college = search.get("college") || "";
  const window = windows.find((w) => w === search.get("window")) ?? "14d";
  const peopleParams = {
    page,
    keyword: keyword || undefined,
    college: college || undefined,
  };
  const eventParams = {
    page,
    keyword: keyword || undefined,
    type: type || undefined,
    level: level || undefined,
    window: board === "history" ? "all" : window,
  };
  const people = useQuery({
    queryKey: ["highlights", school, "people", peopleParams],
    queryFn: () =>
      get<Page<Person> & { colleges: string[] }>(
        "/highlights/people",
        peopleParams,
      ),
    enabled: board === "people",
  });
  const events = useQuery({
    queryKey: ["highlights", school, "events", eventParams],
    queryFn: () => get<Page<RankedEvent>>("/highlights/events", eventParams),
    enabled: board !== "people",
  });
  const result = board === "people" ? people : events;
  function change(key: string, value: string) {
    const next = new URLSearchParams(search);
    if (key === "board") {
      next.delete("keyword");
    }
    if (key !== "page") next.delete("page");
    if (value) next.set(key, value);
    else next.delete(key);
    setSearch(next, { replace: true });
  }
  return (
    <div className="detail-page max-w-4xl">
      <PageTitle title={t("Highlights.title")} />
      <div className="flex flex-wrap gap-2">
        <M3eButton
          variant={board === "people" ? "filled" : "outlined"}
          aria-pressed={board === "people"}
          onClick={() => change("board", "people")}
        >
          {t("Highlights.people")}
        </M3eButton>
        <M3eButton
          variant={board !== "people" ? "filled" : "outlined"}
          aria-pressed={board !== "people"}
          onClick={() => change("board", "recent")}
        >
          {t("Highlights.events")}
        </M3eButton>
      </div>
      {board !== "people" && (
        <div className="flex flex-wrap gap-2">
          {(["recent", "history"] as const).map((b) => (
            <M3eButton
              key={b}
              variant={board === b ? "tonal" : "text"}
              aria-pressed={board === b}
              onClick={() => change("board", b)}
            >
              {t("Highlights." + b)}
            </M3eButton>
          ))}
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          type="search"
          label={t(
            board === "people"
              ? "Highlights.searchPeople"
              : "Discover.searchEvents",
          )}
          value={keyword}
          onChange={(e) => change("keyword", e.target.value)}
        />
        {board === "people" ? (
          <RankingFilter
            label={t("Account.college")}
            value={college}
            options={[
              { value: "", label: t("Highlights.allColleges") },
              ...(people.data?.colleges ?? (college ? [college] : [])).map(
                (value) => ({ value, label: value }),
              ),
            ]}
            onChange={(v) => change("college", v)}
          />
        ) : (
          <>
            <RankingFilter
              label={t("Discover.level")}
              value={level}
              options={options(levels, "Discover.allLevels")}
              onChange={(v) => change("level", v)}
            />
            <RankingFilter
              label={t("Discover.type")}
              value={type}
              options={options(eventTypes, "Discover.allTypes")}
              onChange={(v) => change("type", v)}
            />
          </>
        )}
      </div>
      {board === "recent" && (
        <fieldset className="min-w-0">
          <legend className="muted mb-2 text-sm">
            {t("Highlights.window")}
          </legend>
          <div className="flex flex-wrap gap-2">
            {windows.map((value) => (
              <M3eButton
                key={value}
                variant={value === window ? "tonal" : "outlined"}
                aria-pressed={value === window}
                onClick={() => change("window", value)}
              >
                {t("Highlights." + value)}
              </M3eButton>
            ))}
          </div>
        </fieldset>
      )}
      <ErrorNotice error={result.error} />
      {result.isPending ? (
        <Loading />
      ) : result.data?.total === 0 ? (
        <Empty title={t("Highlights.empty")} />
      ) : null}
      {board === "people"
        ? people.data?.items.map((person, index) => (
            <Panel key={person.id}>
              <Link
                to={"/users/" + person.id + campusSuffix}
                className="flex items-center gap-3"
              >
                <span className="text-primary tabular-nums">
                  {(page - 1) * people.data.pageSize + index + 1}
                </span>
                <UserAvatar user={person} />
                <div className="min-w-0 flex-1">
                  <strong className="card-title">{person.name}</strong>
                  <div className="muted text-sm">{person.college}</div>
                </div>
                <span className="text-primary font-semibold">
                  {t("Highlights.popularity", { count: person.popularity })}
                </span>
              </Link>
            </Panel>
          ))
        : events.data?.items.map((event, index) => (
            <Panel key={event.id}>
              <Link
                to={"/events/" + event.id + campusSuffix}
                className="grid grid-cols-[minmax(4.5rem,24%)_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-5"
              >
                <div className="rank-cover">
                  <EventPoster event={event} thumbnail />
                  <span className="rank-position">
                    {(page - 1) * events.data.pageSize + index + 1}
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="muted text-xs">
                    {t(levels[event.level])} ·{" "}
                    {t(
                      eventTypes[event.type as keyof typeof eventTypes] ??
                        event.type,
                    )}
                  </p>
                  <strong className="card-title mt-1 block wrap-anywhere">
                    {event.name}
                  </strong>
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                    <span className="inline-flex items-center gap-1 font-semibold text-primary">
                      <Icon name="local_fire_department" />
                      {t("Highlights.heat", { count: event.heat })}
                    </span>
                    <span className={event.closed ? "muted" : "text-primary"}>
                      {t(event.closed ? "cards.closed" : "cards.open")}
                    </span>
                  </div>
                  <p className="muted mt-1 text-xs">
                    {t("Highlights.recruiting", {
                      count: event.recruitingTeams,
                    })}{" "}
                    · {t("Highlights.applicants", { count: event.applicants })}
                  </p>
                </div>
              </Link>
            </Panel>
          ))}
      {result.data && (
        <Pager
          page={page}
          pageSize={result.data.pageSize}
          total={result.data.total}
          setPage={(p) => change("page", String(p))}
        />
      )}
    </div>
  );
}
