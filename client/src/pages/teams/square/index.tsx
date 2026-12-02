import { t } from "../../../i18n";
import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { get } from "../../../lib/api";
import { type Page, type Team } from "../../../lib/types";
import { TeamCard } from "../../../components/cards";
import {
  Empty,
  ErrorNotice,
  Field,
  Go,
  Loading,
  Pager,
  PageTitle,
} from "../../../components/ui";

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
