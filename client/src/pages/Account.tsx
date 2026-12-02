import { t } from "../i18n";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Navigate,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import { M3eButton } from "@m3e/react/button";
import { assetUrl, get, queryClient, useCommand } from "../lib/api";
import { useAuth, useTheme } from "../lib/store";
import {
  date,
  splitTags,
  type Account,
  type Application,
  type Message,
  type Page,
  type PublicUser,
  type Team,
} from "../lib/types";
import { TeamCard } from "../components/cards";
import {
  Empty,
  ErrorNotice,
  Field,
  Go,
  Icon,
  Loading,
  Pager,
  PageTitle,
  Panel,
  SelectField,
  Status,
  Tags,
} from "../components/ui";

export function LoginPage({ register = false }: { register?: boolean }) {
  const navigate = useNavigate();
  const location = useLocation();
  const token = useAuth((state) => state.token);
  const setSession = useAuth((state) => state.setSession);
  const command = useCommand<{ token: string; user: Account }>();
  if (token) return <Navigate to="/account/profile" replace />;
  return (
    <div className="mx-auto max-w-lg py-6">
      <div className="mb-7">
        <span className="brand-mark mb-5">
          <Icon name="diversity_3" />
        </span>
        <h1 className="text-3xl font-semibold">
          {register ? t("Account.registerTitle") : t("Account.welcome")}
        </h1>
        <p className="muted mt-3">
          {register
            ? t("Account.registerDescription")
            : t("Account.loginDescription")}
        </p>
      </div>
      <Panel>
        <form
          className="grid gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            const data: Record<string, unknown> = {
              studentId: form.get("studentId"),
              password: form.get("password"),
            };
            if (register)
              Object.assign(data, {
                name: form.get("name"),
                college: form.get("college"),
                major: form.get("major"),
                grade: form.get("grade"),
                skillTags: [],
              });
            command.mutate(
              { path: register ? "/auth/register" : "/auth/login", data },
              {
                onSuccess: (session) => {
                  queryClient.clear();
                  setSession(session.token, session.user);
                  const from = (location.state as { from?: string } | null)
                    ?.from;
                  navigate(
                    from?.startsWith("/") && !from.startsWith("//")
                      ? from
                      : "/",
                    { replace: true },
                  );
                },
              },
            );
          }}
        >
          <Field
            label={t("Account.studentId")}
            name="studentId"
            autoComplete="username"
            inputMode="numeric"
            pattern="[0-9]{6,20}"
            required
            maxLength={20}
          />
          {register && (
            <>
              <Field
                label={t("Account.name")}
                name="name"
                required
                maxLength={120}
              />
              <Field
                label={t("Account.college")}
                name="college"
                required
                maxLength={120}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label={t("Account.major")}
                  name="major"
                  required
                  maxLength={120}
                />
                <Field
                  label={t("Account.grade")}
                  name="grade"
                  pattern="20[0-9]{2}"
                  required
                  placeholder="2025"
                />
              </div>
            </>
          )}
          <Field
            label={t("Account.password")}
            name="password"
            type="password"
            autoComplete={register ? "new-password" : "current-password"}
            required
            minLength={8}
            maxLength={128}
            hint={register ? t("Account.passwordHint") : undefined}
          />
          <ErrorNotice error={command.error} />
          <M3eButton
            variant="filled"
            type="submit"
            disabled={command.isPending}
          >
            {command.isPending
              ? t("Account.submitting")
              : register
                ? t("Account.registerSubmit")
                : t("Account.login")}
          </M3eButton>
        </form>
      </Panel>
      <div className="mt-5 flex items-center justify-center gap-2">
        <span className="muted text-sm">
          {register ? t("Account.hasAccount") : t("Account.noAccount")}
        </span>
        <Go
          to={register ? "/account/login" : "/account/register"}
          variant="text"
        >
          {register ? t("Account.goLogin") : t("Account.createAccount")}
        </Go>
      </div>
      {!register && (
        <Panel className="mt-7">
          <h2 className="mb-3 text-sm font-semibold">
            {t("Account.demoAccounts")}
          </h2>
          <p className="muted text-sm leading-7">
            {t("Account.demoStudent")}
            <br />
            {t("Account.demoLeader")}
            <br />
            {t("Account.demoAdmin")}
            <br />
            {t("Account.demoPassword")}
          </p>
        </Panel>
      )}
    </div>
  );
}

export function ProfilePage() {
  const user = useAuth((state) => state.user)!;
  const setUser = useAuth((state) => state.setUser);
  const command = useCommand<Account>();
  const upload = useCommand<{ avatar: string }>();
  const [saved, setSaved] = useState(false);
  return (
    <div className="max-w-2xl">
      <PageTitle
        title={t("Account.profileTitle")}
        description={t("Account.profileDescription")}
      />
      <div className="mb-7 flex items-center gap-5">
        <span className="avatar-large">
          {user.avatar ? (
            <img
              src={assetUrl(user.avatar)}
              alt={t("Account.avatarAlt", { name: user.name })}
            />
          ) : (
            user.name.slice(0, 1)
          )}
        </span>
        <div>
          <p className="mb-2 font-semibold">{user.name}</p>
          <label className="text-primary cursor-pointer text-sm">
            {upload.isPending
              ? t("Account.uploading")
              : t("Account.changeAvatar")}
            <input
              className="sr-only"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={upload.isPending}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                const data = new FormData();
                data.append("file", file);
                upload.mutate(
                  { path: "/uploads/avatar", data },
                  {
                    onSuccess: ({ avatar }) =>
                      setUser({ ...useAuth.getState().user!, avatar }),
                  },
                );
                event.target.value = "";
              }}
            />
          </label>
          <p className="muted mt-1 text-xs">{t("Account.avatarHint")}</p>
        </div>
      </div>
      <ErrorNotice error={upload.error} />
      <form
        className="grid gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          setSaved(false);
          const form = new FormData(event.currentTarget);
          command.mutate(
            {
              path: "/users/profile",
              method: "PATCH",
              data: {
                name: form.get("name"),
                college: form.get("college"),
                major: form.get("major"),
                grade: form.get("grade"),
                skillTags: splitTags(form.get("skillTags")),
              },
            },
            {
              onSuccess: (account) => {
                setUser(account);
                setSaved(true);
              },
            },
          );
        }}
      >
        <Field
          label={t("Account.studentId")}
          value={user.studentId}
          readOnly
          hint={t("Account.studentIdHint")}
        />
        <Field
          label={t("Account.name")}
          name="name"
          defaultValue={user.name}
          required
          maxLength={120}
        />
        <Field
          label={t("Account.college")}
          name="college"
          defaultValue={user.college}
          required
          maxLength={120}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label={t("Account.major")}
            name="major"
            defaultValue={user.major}
            required
            maxLength={120}
          />
          <Field
            label={t("Account.grade")}
            name="grade"
            defaultValue={user.grade}
            required
            pattern="20[0-9]{2}"
          />
        </div>
        <Field
          label={t("Account.skillTags")}
          name="skillTags"
          defaultValue={user.skillTags?.join("，")}
          hint={t("Account.skillTagsHint")}
        />
        <ErrorNotice error={command.error} />
        {saved && (
          <p role="status" className="text-primary">
            {t("Account.profileSaved")}
          </p>
        )}
        <div className="flex gap-3">
          <M3eButton
            variant="filled"
            type="submit"
            disabled={command.isPending}
          >
            {t("Account.saveProfile")}
          </M3eButton>
          <Go to={"/users/" + user.id} variant="text">
            {t("Account.viewPublicProfile")}
          </Go>
        </div>
      </form>
    </div>
  );
}
export function SettingsPage() {
  const scheme = useTheme((state) => state.scheme);
  const setScheme = useTheme((state) => state.setScheme);
  const command = useCommand();
  const navigate = useNavigate();
  return (
    <div className="max-w-xl">
      <PageTitle title={t("Account.settingsTitle")} />
      <Panel>
        <h2 className="mb-5 text-lg font-medium">{t("Account.appearance")}</h2>
        <SelectField
          label={t("Account.theme")}
          value={scheme}
          onChange={(value) => setScheme(value as typeof scheme)}
          options={[
            { value: "auto", label: t("Account.systemTheme") },
            { value: "light", label: t("Account.lightTheme") },
            { value: "dark", label: t("Account.darkTheme") },
          ]}
        />
      </Panel>
      <div className="mt-8">
        <M3eButton
          variant="outlined"
          disabled={command.isPending}
          onClick={() => {
            command.mutate(
              { path: "/auth/logout" },
              {
                onSuccess: () => {
                  useAuth.getState().clear();
                  queryClient.clear();
                  navigate("/account/login", { replace: true });
                },
              },
            );
          }}
        >
          {t("Account.logout")}
        </M3eButton>
      </div>
      <ErrorNotice error={command.error} />
    </div>
  );
}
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
              <p className="mt-4 whitespace-pre-wrap">{application.intro}</p>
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
export function PublicUserPage() {
  const { userId } = useParams();
  const result = useQuery({
    queryKey: ["user", userId],
    queryFn: () => get<PublicUser>("/users/" + userId),
  });
  if (result.isPending) return <Loading />;
  if (!result.data) return <ErrorNotice error={result.error} />;
  const user = result.data;
  return (
    <div className="max-w-2xl">
      <Panel>
        <div className="flex items-center gap-5">
          <span className="avatar-large">
            {user.avatar ? (
              <img
                src={assetUrl(user.avatar)}
                alt={t("Account.avatarAlt", { name: user.name })}
              />
            ) : (
              user.name.slice(0, 1)
            )}
          </span>
          <div>
            <h1 className="text-3xl font-semibold">{user.name}</h1>
            <p className="muted mt-3">{user.college}</p>
          </div>
        </div>
        <p className="my-6">
          {t("Account.memberProfile", { major: user.major, grade: user.grade })}
        </p>
        <h2 className="mb-4 text-lg font-medium">{t("Account.skillsTitle")}</h2>
        {user.skillTags?.length ? (
          <Tags values={user.skillTags} />
        ) : (
          <p className="muted">{t("Account.noSkills")}</p>
        )}
      </Panel>
    </div>
  );
}
export function MessagesPage() {
  const user = useAuth((state) => state.user)!;
  const [page, setPage] = useState(1);
  const command = useCommand();
  const result = useQuery({
    queryKey: ["messages", user.id, page],
    queryFn: () => get<Page<Message>>("/messages", { page }),
    refetchInterval: 15000,
  });
  return (
    <>
      <PageTitle
        title={t("Account.messagesTitle")}
        description={t("Account.messagesDescription")}
      />
      <ErrorNotice error={result.error || command.error} />
      {result.isPending ? (
        <Loading />
      ) : result.data?.items.length ? (
        <>
          <div className="grid max-w-3xl gap-3">
            {result.data.items.map((message) => (
              <Panel key={message.id}>
                <div className="flex items-start gap-4">
                  <span className="message-icon">
                    <Icon
                      name={
                        message.type === "APPLY"
                          ? "person_add"
                          : message.type === "AUDIT_RESULT"
                            ? "fact_check"
                            : "groups"
                      }
                    />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="font-semibold">
                        {message.templateKey
                          ? t(message.templateKey + ".title")
                          : message.title}{" "}
                        {!message.isRead && (
                          <span className="text-primary text-xs">
                            {t("Account.unread")}
                          </span>
                        )}
                      </h2>
                      <span className="muted text-xs">
                        {date(message.createdAt)}
                      </span>
                    </div>
                    <p className="muted mt-2 text-sm leading-7">
                      {message.templateKey
                        ? t(message.templateKey + ".content", {
                            ...message.templateParams,
                            decision: message.templateParams?.decisionCode
                              ? t(
                                  "decisions." +
                                    message.templateParams.decisionCode,
                                )
                              : "",
                          })
                        : message.content}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {!message.isRead && (
                        <M3eButton
                          variant="text"
                          disabled={command.isPending}
                          onClick={() =>
                            command.mutate({
                              path: "/messages/" + message.id + "/read",
                              method: "PATCH",
                            })
                          }
                        >
                          {t("Account.markRead")}
                        </M3eButton>
                      )}
                      <Go
                        to={
                          message.type === "APPLY" ||
                          message.targetType === "team" ||
                          message.targetType === "recruit"
                            ? "/account/my-teams"
                            : message.targetType === "competition"
                              ? "/events"
                              : "/account/applications"
                        }
                        variant="text"
                      >
                        {t("Account.viewRelated")}
                      </Go>
                    </div>
                  </div>
                </div>
              </Panel>
            ))}
          </div>
          <Pager
            page={page}
            total={result.data.total}
            pageSize={12}
            setPage={setPage}
          />
        </>
      ) : (
        !result.error && (
          <Empty title={t("Account.noMessages")} icon="notifications_none" />
        )
      )}
    </>
  );
}
