import { t } from "../../../i18n";
import { useQuery } from "@tanstack/react-query";
import { get } from "../../../lib/api";
import { useAuth } from "../../../lib/store";
import { type Team } from "../../../lib/types";
import { TeamCard } from "../../../components/cards";
import {
  Empty,
  ErrorNotice,
  Go,
  Loading,
  PageTitle,
} from "../../../components/ui";

export function MyTeamsPage() {
  const user = useAuth((state) => state.user)!;
  const result = useQuery({
    queryKey: ["my-teams", user.id],
    queryFn: () => get<Team[]>("/teams/my"),
  });
  return (
    <>
      <PageTitle
        title={t("Account.myTeamsTitle")}
        description={t("Account.myTeamsDescription")}
        action={
          <Go to="/teams/create" icon="add">
            {t("Account.createTeam")}
          </Go>
        }
      />
      <ErrorNotice error={result.error} />
      {result.isPending ? (
        <Loading />
      ) : result.data?.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {result.data.map((team) => (
            <TeamCard key={team.id} team={team} mine />
          ))}
        </div>
      ) : (
        !result.error && (
          <Empty title={t("Account.noTeams")} icon="groups">
            <Go to="/teams" variant="text">
              {t("Account.browseTeams")}
            </Go>
          </Empty>
        )
      )}
    </>
  );
}
