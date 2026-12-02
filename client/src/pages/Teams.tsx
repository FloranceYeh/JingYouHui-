import { t } from "../i18n";
import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { M3eButton } from "@m3e/react/button";
import { get, useCommand } from "../lib/api";
import { useAuth } from "../lib/store";
import { UserAvatar } from "../components/UserAvatar";
import {
  date,
  eventTypes,
  levels,
  splitTags,
  type Application,
  type Competition,
  type Page,
  type Team,
} from "../lib/types";
import {
  Empty,
  ErrorNotice,
  Field,
  Go,
  Loading,
  PageTitle,
  Panel,
  SelectField,
  Status,
  Tags,
} from "../components/ui";

export function EventSubmitPage() {
  const command = useCommand<Competition>();
  const navigate = useNavigate();
  const [level, setLevel] = useState("SCHOOL");
  const [type, setType] = useState("PROGRAMMING");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    command.mutate(
      {
        path: "/competitions",
        data: {
          name: form.get("name"),
          organizer: form.get("organizer"),
          level,
          type,
          signEnd: new Date(String(form.get("signEnd"))).toISOString(),
          contestStart: new Date(
            String(form.get("contestStart")),
          ).toISOString(),
          description: form.get("description"),
        },
      },
      { onSuccess: (competition) => navigate("/events/" + competition.id) },
    );
  }
  return (
    <div className="max-w-2xl">
      <PageTitle
        title={t("Teams.eventSubmitTitle")}
        description={t("Teams.eventSubmitDescription")}
      />
      <form onSubmit={submit} className="grid gap-5">
        <Field
          label={t("Teams.eventName")}
          name="name"
          required
          maxLength={120}
        />
        <Field
          label={t("Teams.organizer")}
          name="organizer"
          required
          maxLength={120}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            label={t("Teams.level")}
            value={level}
            onChange={setLevel}
            options={Object.entries(levels).map(([value, label]) => ({
              value,
              label: t(label),
            }))}
          />
          <SelectField
            label={t("Teams.type")}
            value={type}
            onChange={setType}
            options={Object.entries(eventTypes).map(([value, label]) => ({
              value,
              label: t(label),
            }))}
          />
          <Field
            label={t("Teams.signEnd")}
            name="signEnd"
            type="datetime-local"
            required
          />
          <Field
            label={t("Teams.contestStart")}
            name="contestStart"
            type="datetime-local"
            required
          />
        </div>
        <Field
          label={t("Teams.eventDescription")}
          name="description"
          multiline
          required
          maxLength={10000}
        />
        <ErrorNotice error={command.error} />
        <div className="flex gap-3">
          <M3eButton
            type="submit"
            variant="filled"
            disabled={command.isPending}
          >
            {t("Teams.submitReview")}
          </M3eButton>
          <Go to="/events" variant="text">
            {t("Teams.cancel")}
          </Go>
        </div>
      </form>
    </div>
  );
}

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
        <div className="flex gap-3">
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
function readTeam(form: FormData) {
  return {
    name: form.get("name"),
    description: form.get("description"),
    maxMember: Number(form.get("maxMember")),
    requireText: form.get("requireText") || "",
    needMajor: splitTags(form.get("needMajor")),
    needSkills: splitTags(form.get("needSkills")),
  };
}
function TeamFields({ team }: { team?: Team }) {
  return (
    <>
      <Field
        label={t("Teams.name")}
        name="name"
        required
        defaultValue={team?.name}
        maxLength={120}
      />
      <Field
        label={t("Teams.description")}
        name="description"
        required
        multiline
        defaultValue={team?.description}
        maxLength={10000}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label={t("Teams.capacity")}
          name="maxMember"
          type="number"
          min={1}
          max={30}
          required
          defaultValue={team?.maxMember ?? 5}
        />
        <Field
          label={t("Teams.major")}
          name="needMajor"
          defaultValue={team?.needMajor?.join("，")}
          hint={t("Teams.majorHint")}
        />
      </div>
      <Field
        label={t("Teams.skills")}
        name="needSkills"
        defaultValue={team?.needSkills?.join("，")}
        hint={t("Teams.skillsHint")}
      />
      <Field
        label={t("Teams.expectations")}
        name="requireText"
        multiline
        defaultValue={team?.requireText ?? ""}
        maxLength={5000}
      />
    </>
  );
}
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
            <h1 className="text-3xl font-semibold">{team.name}</h1>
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
              <div className="flex gap-3">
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
                    {member.name}{" "}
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
export function TeamApplyPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const team = useQuery({
    queryKey: ["team", id],
    queryFn: () => get<Team>("/teams/" + id),
  });
  const command = useCommand();
  if (team.isPending) return <Loading />;
  if (!team.data) return <ErrorNotice error={team.error} />;
  return (
    <div className="max-w-2xl">
      <PageTitle
        title={t("Teams.applyTitle", { name: team.data.name })}
        description={t("Teams.applyPrivacy")}
      />
      <form
        className="grid gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          command.mutate(
            {
              path: "/applications",
              data: {
                teamId: Number(id),
                intro: form.get("intro"),
                advantage: form.get("advantage") || "",
                contact: form.get("contact"),
              },
            },
            { onSuccess: () => navigate("/account/applications") },
          );
        }}
      >
        <Field
          label={t("Teams.intro")}
          name="intro"
          multiline
          required
          maxLength={10000}
        />
        <Field
          label={t("Teams.advantage")}
          name="advantage"
          multiline
          maxLength={5000}
        />
        <Field
          label={t("Teams.contact")}
          name="contact"
          required
          maxLength={200}
          hint={t("Teams.contactHint")}
        />
        <ErrorNotice error={command.error} />
        <div className="flex gap-3">
          <M3eButton
            variant="filled"
            type="submit"
            disabled={command.isPending}
          >
            {t("Teams.submitApplication")}
          </M3eButton>
          <Go to={"/teams/" + id} variant="text">
            {t("Teams.backTeam")}
          </Go>
        </div>
      </form>
    </div>
  );
}
export function TeamManagePage() {
  const { id } = useParams();
  const user = useAuth((state) => state.user);
  const teamQuery = useQuery({
    queryKey: ["team", id, user?.id],
    queryFn: () => get<Team>("/teams/" + id),
  });
  const isLeader = !!user && teamQuery.data?.leaderId === user.id;
  const applications = useQuery({
    queryKey: ["team-applications", id, user?.id],
    queryFn: () => get<Application[]>("/applications/team/" + id),
    enabled: isLeader,
  });
  const command = useCommand();
  const [reason, setReason] = useState<Record<number, string>>({});
  const [confirm, setConfirm] = useState(false);
  const [saved, setSaved] = useState(false);
  const navigate = useNavigate();
  if (teamQuery.isPending) return <Loading />;
  if (!teamQuery.data) return <ErrorNotice error={teamQuery.error} />;
  if (!isLeader) return <Empty title={t("Teams.leaderRequired")} />;
  const team = teamQuery.data;
  return (
    <>
      <PageTitle
        title={t("Teams.manageTitle", { name: team.name })}
        action={
          <Go to={"/teams/" + id} variant="outlined">
            {t("Teams.backTeam")}
          </Go>
        }
      />
      <ErrorNotice error={command.error} />
      <section className="mb-8">
        <h2 className="mb-4 text-xl font-medium">{t("Teams.applications")}</h2>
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
                    {application.user.name}
                  </Link>
                  <Status value={application.status} />
                </div>
                <p className="muted mt-2 text-sm">
                  {t("Teams.memberProfile", {
                    major: application.user.major,
                    grade: application.user.grade,
                  })}
                </p>
                <p className="mt-4 whitespace-pre-wrap">{application.intro}</p>
                {application.advantage && (
                  <p className="muted mt-3 whitespace-pre-wrap">
                    {application.advantage}
                  </p>
                )}
                <p className="mt-3 text-sm">
                  {t("Teams.contactValue", {
                    contact: application.contact ?? "",
                  })}
                </p>
                {application.status === "PENDING" && (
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
                    <div className="flex gap-3">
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
                          command.isPending || !reason[application.id]?.trim()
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
      <section className="max-w-2xl">
        <h2 className="mb-4 text-xl font-medium">{t("Teams.recruitInfo")}</h2>
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <Status value={team.recruit?.reviewStatus || "PENDING"} />
          <Status value={team.status} />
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
          <p className="muted text-sm">{t("Teams.editReviewHint")}</p>
          {saved && (
            <p role="status" className="text-primary">
              {t("Teams.submitted")}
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
            {t("Teams.saveAndReview")}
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
              <div className="flex gap-3">
                <M3eButton
                  variant="filled"
                  disabled={command.isPending}
                  onClick={() =>
                    command.mutate(
                      { path: "/teams/" + id + "/dissolve" },
                      { onSuccess: () => navigate("/account/my-teams") },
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
