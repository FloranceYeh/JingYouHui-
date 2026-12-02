import { t } from "../../../i18n";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { M3eButton } from "@m3e/react/button";
import { get, useCommand } from "../../../lib/api";
import { useAuth } from "../../../lib/store";
import { UserAvatar } from "../../../components/UserAvatar";
import { date, type Team } from "../../../lib/types";
import {
  ErrorNotice,
  Go,
  Loading,
  Panel,
  Status,
  Tags,
} from "../../../components/ui";

export function TeamDetailPage() {
  const { id } = useParams();
  const user = useAuth((state) => state.user);
  const result = useQuery({
    queryKey: ["team", id, user?.id],
    queryFn: () => get<Team>("/teams/" + id),
  });
  const command = useCommand();
  const navigate = useNavigate();
  const [confirmQuit, setConfirmQuit] = useState(false);
  if (result.isPending) return <Loading />;
  if (!result.data) return <ErrorNotice error={result.error} />;
  const team = result.data;
  const isMember = team.members.some((member) => member.userId === user?.id);
  const isLeader = team.leaderId === user?.id;
  const canApply =
    team.status === "OPEN" &&
    team.recruit?.reviewStatus === "APPROVED" &&
    new Date(team.competition.signEnd) > new Date() &&
    !isMember;
  return (
    <>
      <Go to="/teams" icon="arrow_back" variant="text">
        {t("Teams.square")}
      </Go>
      <div className="mt-4 grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(260px,1fr)]">
        <div>
          <Link className="eyebrow" to={"/events/" + team.competitionId}>
            {team.competition.name}
          </Link>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <h1 className="selectable-text text-3xl font-semibold">{team.name}</h1>
            <Status value={team.status} />
          </div>
          {team.recruit?.reviewStatus !== "APPROVED" && (
            <div className="mt-4 flex items-center gap-3">
              <Status value={team.recruit?.reviewStatus ?? "PENDING"} />
              <span className="muted text-sm">
                {team.recruit?.rejectReason || t("Teams.pendingReviewHint")}
              </span>
            </div>
          )}
          <section className="prose-content my-8">
            <h2>{t("Teams.about")}</h2>
            <p>{team.description}</p>
          </section>
          <section className="mb-8">
            <h2 className="mb-4 text-xl font-medium">
              {t("Teams.skillsTitle")}
            </h2>
            <Tags values={team.needSkills} />
            <p className="muted mt-4 text-sm">
              {t("Teams.majorValue", {
                major: team.needMajor?.join("、") || t("Teams.anyMajor"),
              })}
            </p>
          </section>
          {team.requireText && (
            <section className="prose-content mb-8">
              <h2>{t("Teams.expectations")}</h2>
              <p>{team.requireText}</p>
            </section>
          )}
          <div className="flex flex-wrap gap-3">
            {canApply && (
              <Go to={"/teams/" + id + "/apply"} icon="group_add">
                {t("Teams.apply")}
              </Go>
            )}
            {isLeader && (
              <Go to={"/teams/" + id + "/manage"} icon="settings">
                {t("Teams.manage")}
              </Go>
            )}
            {isMember && !isLeader && (
              <M3eButton
                variant="outlined"
                onClick={() => setConfirmQuit(true)}
              >
                {t("Teams.quit")}
              </M3eButton>
            )}
          </div>
          {confirmQuit && (
            <Panel className="mt-4">
              <p className="mb-3">
                {t("Teams.quitConfirm", { name: team.name })}
              </p>
              <div className="flex flex-wrap gap-3">
                <M3eButton
                  variant="filled"
                  disabled={command.isPending}
                  onClick={() =>
                    command.mutate(
                      { path: "/teams/" + id + "/quit" },
                      { onSuccess: () => navigate("/account/my-teams") },
                    )
                  }
                >
                  {t("Teams.confirmQuit")}
                </M3eButton>
                <M3eButton onClick={() => setConfirmQuit(false)}>
                  {t("Teams.cancel")}
                </M3eButton>
              </div>
            </Panel>
          )}
          <ErrorNotice error={command.error} />
        </div>
        <Panel>
          <h2 className="mb-4 text-lg font-medium">
            {t("Teams.members")}{" "}
            <span className="muted text-sm">
              {team.members.length} / {team.maxMember}
            </span>
          </h2>
          <div className="grid gap-4">
            {team.members.map(({ user: member }) => (
              <Link
                className="flex items-center gap-3"
                key={member.id}
                to={"/users/" + member.id}
              >
                <UserAvatar user={member} />
                <div>
                  <p>
                    <span className="selectable-text">{member.name}</span>{" "}
                    {member.id === team.leaderId && (
                      <span className="text-primary text-xs">
                        {t("Teams.leader")}
                      </span>
                    )}
                  </p>
                  <p className="muted mt-1 text-xs">{member.major}</p>
                </div>
              </Link>
            ))}
          </div>
          <p className="muted mt-6 border-t border-outline-variant pt-4 text-sm">
            {t("Teams.deadlineValue", { date: date(team.competition.signEnd) })}
          </p>
        </Panel>
      </div>
    </>
  );
}
