import { t } from "../../../i18n";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { get } from "../../../lib/api";
import {
  eventTypes,
  levels,
  type Competition,
  type Page,
} from "../../../lib/types";
import { EventCard } from "../../../components/cards";
import { SearchFilters } from "../../../components/SearchFilters";
import {
  Empty,
  ErrorNotice,
  Field,
  Loading,
  Pager,
  PageTitle,
  SelectField,
} from "../../../components/ui";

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
      <PageTitle title={t("Discover.eventsTitle")} />
      <form
        className="mb-6 grid gap-3"
        onSubmit={(event) => event.preventDefault()}
      >
        <Field
          label={t("Discover.searchEvents")}
          type="search"
          value={keyword}
          onChange={(event) => update("keyword", event.target.value)}
        />
        <SearchFilters activeCount={Number(!!level) + Number(!!type)}>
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
        </SearchFilters>
      </form>
      <ErrorNotice error={result.error} />
      {result.isPending ? (
        <Loading />
      ) : result.data?.items.length ? (
        <>
          <p className="muted mb-4 text-sm">
            {t("Discover.eventTotal", { count: result.data.total })}
          </p>
          <div className="grid gap-(--content-gap) md:grid-cols-2 xl:grid-cols-3">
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
