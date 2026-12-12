import { CommentThread } from "../../../components/CardComments";
import { t } from "../../../i18n";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { M3eButton } from "@m3e/react/button";
import { get, useCommand } from "../../../lib/api";
import { canManage as hasPermission } from "../../../lib/types";
import { useAuth } from "../../../lib/store";
import { UserAvatar } from "../../../components/UserAvatar";
import { date, hasPublicRecruitment, type Team } from "../../../lib/types";
import {
  ErrorNotice,
  Go,
  Icon,
  Loading,
  PageTitle,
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
  const canManage = isLeader || hasPermission(user, "TEAMS");
  const canApply =
    (!user || user.role === "STUDENT") &&
    team.status === "OPEN" &&
    team.recruit?.reviewStatus === "APPROVED" &&
    new Date(team.competition.signEnd) > new Date() &&
    !isMember;
  return (
    <div className="detail-page max-w-6xl">
      <PageTitle title={t("Teams.teamInfoTitle")} />
      <Panel className="detail-card" variant="filled">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <div className="brand-mark">
              <Icon name="groups" />
            </div>
            <div className="min-w-0">
              <h2 className="selectable-text mb-1 text-2xl leading-snug font-semibold wrap-anywhere sm:text-3xl">
                {team.name}
              </h2>
              <Link
                className="text-primary selectable-text font-semibold underline-offset-4 hover:underline"
                to={"/events/" + team.competitionId}
              >
                {team.competition.name}
              </Link>
              <div className="mt-2">
                <Status value={team.status} />
              </div>
            </div>
          </div>
          {(canApply || isMember || canManage) && (
            <div className="flex flex-wrap gap-3">
              {canApply && (
                <Go to={"/teams/" + id + "/apply"} icon="group_add">
                  {t("Teams.apply")}
                </Go>
              )}
              {canManage && (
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
          )}
        </div>
        {team.recruit?.reviewStatus !== "APPROVED" && (
          <div className="border-outline-variant mt-4 flex flex-wrap items-center gap-3 border-t pt-4">
            <Status value={team.recruit?.reviewStatus ?? "PENDING"} />
            <span className="muted selectable-text text-sm">
              {team.recruit?.rejectReason || t("Teams.pendingReviewHint")}
            </span>
          </div>
        )}
        {confirmQuit && (
          <div className="border-outline-variant mt-4 border-t pt-4">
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
          </div>
        )}
        <ErrorNotice error={command.error} />
      </Panel>
      <div className="grid items-start gap-4 sm:gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(260px,1fr)]">
        <div className="grid min-w-0 gap-4 sm:gap-6">
          <Panel className="detail-card">
            <section>
              <h2 className="detail-heading">{t("Teams.about")}</h2>
              <p className="detail-copy selectable-text">{team.description}</p>
            </section>
          </Panel>
          <Panel className="detail-card">
            <section>
              <h2 className="detail-heading mb-3">{t("Teams.skillsTitle")}</h2>
              <Tags values={team.needSkills} />
              <p className="muted selectable-text mt-3 text-sm">
                {t("Teams.majorValue", {
                  major: team.needMajor?.join("、") || t("Teams.anyMajor"),
                })}
              </p>
            </section>
            {team.requireText && (
              <section className="border-outline-variant mt-4 border-t pt-4">
                <h2 className="detail-heading">{t("Teams.expectations")}</h2>
                <p className="detail-copy selectable-text">
                  {team.requireText}
                </p>
              </section>
            )}
          </Panel>
        </div>
        <Panel className="detail-card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="detail-heading">{t("Teams.members")}</h2>
            <span className="tag">
              {t("cards.members", {
                current: team.members.length,
                max: team.maxMember,
              })}
            </span>
          </div>
          <ul className="divide-outline-variant mt-3 divide-y">
            {team.members.map(({ user: member }) => (
              <li key={member.id} className="py-1">
                <Link
                  className="hover:bg-surface-container-low flex min-w-0 items-center gap-3 rounded-xl px-2 py-2"
                  to={"/users/" + member.id}
                >
                  <UserAvatar user={member} />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium">
                      <span className="selectable-text min-w-0">
                        {member.name}
                      </span>
                      {member.id === team.leaderId && (
                        <span className="bg-primary-container text-on-primary-container rounded-full px-2 py-0.5 text-xs">
                          {t("Teams.leader")}
                        </span>
                      )}
                    </p>
                    <p className="muted mt-1 text-xs">{member.major}</p>
                  </div>
                  <span className="muted flex shrink-0">
                    <Icon name="chevron_right" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="muted selectable-text border-outline-variant mt-3 border-t pt-4 text-sm">
            {t("Teams.deadlineValue", { date: date(team.competition.signEnd) })}
          </p>
        </Panel>
      </div>
      {hasPublicRecruitment(team) && (
        <Panel className="detail-card">
          <h2 className="detail-heading">{t("Comments.title")}</h2>
          <CommentThread target="teams" id={team.id} />
        </Panel>
      )}
    </div>
  );
}
