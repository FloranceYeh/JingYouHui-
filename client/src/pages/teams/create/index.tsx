import { t } from "../../../i18n";
import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router-dom";
import { M3eButton } from "@m3e/react/button";
import { get, useCommand } from "../../../lib/api";
import { type Competition, type Page, type Team } from "../../../lib/types";
import {
  ErrorNotice,
  Go,
  PageTitle,
  SelectField,
} from "../../../components/ui";
import { TeamFields, readTeam } from "../components/TeamFields";
export function TeamCreatePage() {
  const [search] = useSearchParams();
  const [competitionId, setCompetitionId] = useState(
    search.get("competitionId") || "",
  );
  const events = useQuery({
    queryKey: ["events", "create-team"],
    queryFn: () => get<Page<Competition>>("/competitions", { pageSize: 50 }),
  });
  const command = useCommand<Team>();
  const navigate = useNavigate();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    command.mutate(
      {
        path: "/teams",
        data: { ...readTeam(form), competitionId: Number(competitionId) },
      },
      { onSuccess: (team) => navigate("/teams/" + team.id) },
    );
  }
  return (
    <div className="max-w-2xl">
      <PageTitle
        title={t("Teams.createTitle")}
        description={t("Teams.createDescription")}
      />
      <ErrorNotice error={events.error} />
      <form className="grid gap-5" onSubmit={submit}>
        <SelectField
          label={t("Teams.selectEvent")}
          required
          value={competitionId}
          onChange={setCompetitionId}
          options={[
            { value: "", label: t("Teams.selectEventPlaceholder") },
            ...(events.data?.items ?? [])
              .filter((event) => new Date(event.signEnd) > new Date())
              .map((event) => ({ value: String(event.id), label: event.name })),
          ]}
        />
        <TeamFields />
        <ErrorNotice error={command.error} />
        <div className="flex flex-wrap gap-3">
          <M3eButton
            type="submit"
            variant="filled"
            disabled={command.isPending || !competitionId}
          >
            {t("Teams.createSubmit")}
          </M3eButton>
          <Go to="/teams" variant="text">
            {t("Teams.cancel")}
          </Go>
        </div>
      </form>
    </div>
  );
}
