import { Directory } from "../components/Directory";
import { Go, Panel, Status } from "../../../components/ui";
import type { Team } from "../../../lib/types";
import { t } from "../../../i18n";

export function AdminTeamsPage() {
  return (
    <Directory<Team>
      path="/admin/teams"
      title={t("Admin.teams")}
      searchLabel={t("Discover.searchTeams")}
    >
      {(team) => (
        <Panel key={team.id}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="card-title">{team.name}</h2>
            <Status value={team.status} />
          </div>
          <p className="muted my-3 text-sm">
            {team.competition.name} · {team.leader.name}
          </p>
          <Go to={"/teams/" + team.id + "/manage"} variant="tonal">
            {t("Teams.manage")}
          </Go>
        </Panel>
      )}
    </Directory>
  );
}
