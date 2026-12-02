import { t } from "../../../i18n";
import { useQuery } from "@tanstack/react-query";
import { get } from "../../../lib/api";
import { useAuth } from "../../../lib/store";
import { type Application } from "../../../lib/types";
import {
  Empty,
  ErrorNotice,
  Go,
  Loading,
  PageTitle,
  Panel,
  Status,
} from "../../../components/ui";

export function MyApplicationsPage() {
  const user = useAuth((state) => state.user)!;
  const result = useQuery({
    queryKey: ["my-applications", user.id],
    queryFn: () => get<Application[]>("/applications/my"),
  });
  return (
    <>
      <PageTitle
        title={t("Account.myApplicationsTitle")}
        description={t("Account.myApplicationsDescription")}
      />
      <ErrorNotice error={result.error} />
      {result.isPending ? (
        <Loading />
      ) : result.data?.length ? (
        <div className="grid max-w-3xl gap-4">
          {result.data.map((application) => (
            <Panel key={application.id}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-semibold">
                  {application.team.name}
                </h2>
                <Status value={application.status} />
              </div>
              <p className="muted mt-2 text-sm">
                {application.team.competition.name}
              </p>
              <p className="selectable-text mt-4 whitespace-pre-wrap">
                {application.intro}
              </p>
              {application.rejectReason && (
                <p className="muted mt-3">
                  {t("Account.rejectionValue", {
                    reason: application.rejectReason,
                  })}
                </p>
              )}
              <div className="mt-4">
                <Go to="/account/my-teams" variant="text">
                  {t("Account.viewMyTeams")}
                </Go>
                <Go to="/teams" variant="text">
                  {t("Account.browseRecruiting")}
                </Go>
              </div>
            </Panel>
          ))}
        </div>
      ) : (
        !result.error && (
          <Empty title={t("Account.noApplications")}>
            <Go to="/teams" variant="text">
              {t("Account.findTeam")}
            </Go>
          </Empty>
        )
      )}
    </>
  );
}
