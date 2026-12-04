import { t } from "../../../i18n";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { get } from "../../../lib/api";
import { type Page, type Team } from "../../../lib/types";
import { TeamCard } from "../../../components/cards";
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

const fields = [
  "all",
  "team",
  "leader",
  "member",
  "competition",
  "school",
] as const;
type MatchField = (typeof fields)[number];
type SearchTeam = Team & { matchedFields?: MatchField[] };

export function TeamListPage() {
  const { id } = useParams();
  const [keyword, setKeyword] = useState("");
  const [matchField, setMatchField] = useState<MatchField>("all");
  const [skill, setSkill] = useState("");
  const [major, setMajor] = useState("");
  const [page, setPage] = useState(1);
  const params = {
    page,
    competitionId: id ? Number(id) : undefined,
    keyword: keyword.trim() || undefined,
    matchField: keyword.trim() && matchField !== "all" ? matchField : undefined,
    skill: skill || undefined,
    major: major || undefined,
  };
  const result = useQuery({
    queryKey: ["teams", params],
    queryFn: () => get<Page<SearchTeam>>("/teams", params),
  });
  return (
    <>
      <PageTitle
        title={id ? t("Discover.eventTeamsTitle") : t("Discover.teamSquare")}
      />
      <div className="mb-6 grid gap-3">
        <Field
          label={t("Discover.searchTeams")}
          type="search"
          value={keyword}
          onChange={(event) => {
            setKeyword(event.target.value);
            setPage(1);
          }}
        />
        {keyword.trim() && (
          <SelectField
            label={t("Discover.matchField")}
            value={matchField}
            options={fields.map((value) => ({
              value,
              label: t("Discover.matchFields." + value),
            }))}
            onChange={(value) => {
              setMatchField(value as MatchField);
              setPage(1);
            }}
          />
        )}
        <SearchFilters
          activeCount={Number(!!major.trim()) + Number(!!skill.trim())}
        >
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
        </SearchFilters>
      </div>
      <ErrorNotice error={result.error} />
      {result.isPending ? (
        <Loading />
      ) : result.data?.items.length ? (
        <>
          <p className="muted mb-4 text-sm">
            {t("Discover.recruitTotal", { count: result.data.total })}
          </p>
          <div className="grid gap-(--content-gap) md:grid-cols-2 xl:grid-cols-3">
            {result.data.items.map((team) => (
              <div key={team.id} className="flex min-w-0 flex-col gap-2">
                {team.matchedFields?.length ? (
                  <p className="muted text-sm">
                    {t("Discover.matchedBy", {
                      fields: team.matchedFields
                        .map((field) => t("Discover.matchFields." + field))
                        .join("、"),
                    })}
                  </p>
                ) : null}
                <TeamCard team={team} />
              </div>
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
