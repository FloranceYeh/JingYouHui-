import { t } from "../../../i18n";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { M3eButton } from "@m3e/react/button";
import { get, useCommand } from "../../../lib/api";
import { canManage as hasPermission } from "../../../lib/types";
import { useAuth } from "../../../lib/store";
import { UserAvatar } from "../../../components/UserAvatar";
import { type Application, type Team } from "../../../lib/types";
import {
  Empty,
  ErrorNotice,
  Field,
  Loading,
  PageTitle,
  Panel,
  Status,
} from "../../../components/ui";
import { TeamFields, readTeam } from "../components/TeamFields";
export function TeamManagePage() {
  const { id } = useParams();
  const user = useAuth((state) => state.user);
  const teamQuery = useQuery({
    queryKey: ["team", id, user?.id],
    queryFn: () => get<Team>("/teams/" + id),
  });
  const isLeader = !!user && teamQuery.data?.leaderId === user.id;
  const admin = hasPermission(user, "TEAMS");
  const canReviewApplications = isLeader || user?.role === "SUPER_ADMIN";
  const applications = useQuery({
    queryKey: ["team-applications", id, user?.id],
    queryFn: () => get<Application[]>("/applications/team/" + id),
    enabled: canReviewApplications,
  });
  const command = useCommand();
  const [reason, setReason] = useState<Record<number, string>>({});
  const [confirm, setConfirm] = useState(false);
  const [saved, setSaved] = useState(false);
  const navigate = useNavigate();
  if (teamQuery.isPending) return <Loading />;
  if (!teamQuery.data) return <ErrorNotice error={teamQuery.error} />;
  if (!isLeader && !admin) return <Empty title={t("Teams.leaderRequired")} />;
  const team = teamQuery.data;
  return (
    <>
      <PageTitle title={t("Teams.manageTitle", { name: team.name })} />
      <ErrorNotice error={command.error} />
      {canReviewApplications && (
        <section className="mb-8">
          <h2 className="mb-4 text-xl font-medium">
            {t("Teams.applications")}
          </h2>
          <ErrorNotice error={applications.error} />
          {applications.isPending ? (
            <Loading />
          ) : applications.data?.length ? (
            <div className="grid gap-4">
              {applications.data.map((application) => (
                <Panel key={application.id}>
                  <div className="flex items-center justify-between gap-3">
                    <Link
                      className="flex items-center gap-3 font-semibold"
                      to={"/users/" + application.userId}
                    >
                      <UserAvatar user={application.user} />
                      <span className="selectable-text">
                        {application.user.name}
                      </span>
                    </Link>
                    <Status
                      value={application.endReason ?? application.status}
                    />
                  </div>
                  <p className="muted mt-2 text-sm">
                    {t("Teams.memberProfile", {
                      major: application.user.major,
                      grade: application.user.grade,
                    })}
                  </p>
                  <p className="selectable-text mt-4 whitespace-pre-wrap">
                    {application.intro}
                  </p>
                  {application.advantage && (
                    <p className="muted selectable-text mt-3 whitespace-pre-wrap">
                      {application.advantage}
                    </p>
                  )}
                  <p className="selectable-text mt-3 text-sm">
                    {t("Teams.contactValue", {
                      contact: application.contact ?? "",
                    })}
                  </p>
                  {application.status === "PENDING" &&
                    !application.endReason && (
                      <div className="mt-4 grid gap-3">
                        <Field
                          label={t("Teams.rejectReason")}
                          value={reason[application.id] || ""}
                          onChange={(event) =>
                            setReason({
                              ...reason,
                              [application.id]: event.target.value,
                            })
                          }
                          maxLength={500}
                        />
                        <div className="flex flex-wrap gap-3">
                          <M3eButton
                            variant="filled"
                            disabled={command.isPending}
                            onClick={() =>
                              command.mutate({
                                path: "/applications/" + application.id,
                                method: "PATCH",
                                data: { status: "ACCEPTED" },
                              })
                            }
                          >
                            {t("Teams.accept")}
                          </M3eButton>
                          <M3eButton
                            variant="outlined"
                            disabled={
                              command.isPending ||
                              !reason[application.id]?.trim()
                            }
                            onClick={() =>
                              command.mutate({
                                path: "/applications/" + application.id,
                                method: "PATCH",
                                data: {
                                  status: "REJECTED",
                                  rejectReason: reason[application.id],
                                },
                              })
                            }
                          >
                            {t("Teams.reject")}
                          </M3eButton>
                        </div>
                      </div>
                    )}
                  {application.rejectReason && (
                    <p className="muted mt-3">
                      {t("Teams.rejectionValue", {
                        reason: application.rejectReason,
                      })}
                    </p>
                  )}
                </Panel>
              ))}
            </div>
          ) : (
            <Empty title={t("Teams.noApplications")} />
          )}
        </section>
      )}
      <section className="max-w-2xl">
        <h2 className="mb-4 text-xl font-medium">{t("Teams.recruitInfo")}</h2>
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <Status value={team.recruit?.reviewStatus || "PENDING"} />
          <Status value={team.status} />
          {isLeader && (
            <M3eButton
              variant="text"
              disabled={
                command.isPending ||
                ["DISSOLVED", "EXPIRED"].includes(team.status)
              }
              onClick={() =>
                command.mutate(
                  { path: "/teams/" + id + "/recruit" },
                  { onSuccess: () => setSaved(true) },
                )
              }
            >
              {t("Teams.resubmit")}
            </M3eButton>
          )}
        </div>
        <form
          className="grid gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            setSaved(false);
            command.mutate(
              {
                path: "/teams/" + id,
                method: "PATCH",
                data: readTeam(new FormData(event.currentTarget)),
              },
              { onSuccess: () => setSaved(true) },
            );
          }}
        >
          <TeamFields team={team} />
          {!admin && (
            <p className="muted text-sm">{t("Teams.editReviewHint")}</p>
          )}
          {saved && (
            <p role="status" className="text-primary">
              {admin ? t("Admin.saved") : t("Teams.submitted")}
            </p>
          )}
          <M3eButton
            className="justify-self-start"
            variant="filled"
            type="submit"
            disabled={
              command.isPending ||
              ["DISSOLVED", "EXPIRED"].includes(team.status)
            }
          >
            {admin ? t("Admin.save") : t("Teams.saveAndReview")}
          </M3eButton>
        </form>
        <div className="mt-10 border-t border-outline-variant pt-6">
          <M3eButton
            variant="outlined"
            disabled={team.status === "DISSOLVED"}
            onClick={() => setConfirm(true)}
          >
            {t("Teams.dissolve")}
          </M3eButton>
          {confirm && (
            <div className="mt-4">
              <p className="mb-3">{t("Teams.dissolveConfirm")}</p>
              <div className="flex flex-wrap gap-3">
                <M3eButton
                  variant="filled"
                  disabled={command.isPending}
                  onClick={() =>
                    command.mutate(
                      { path: "/teams/" + id + "/dissolve" },
                      {
                        onSuccess: () =>
                          navigate(
                            admin ? "/admin/teams" : "/account/my-teams",
                          ),
                      },
                    )
                  }
                >
                  {t("Teams.confirmDissolve")}
                </M3eButton>
                <M3eButton onClick={() => setConfirm(false)}>
                  {t("Teams.cancel")}
                </M3eButton>
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
