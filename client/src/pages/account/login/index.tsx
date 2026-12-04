import { t } from "../../../i18n";
import { useState } from "react";
import { SchoolField } from "../../../components/SchoolField";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { M3eButton } from "@m3e/react/button";
import { queryClient, useCommand } from "../../../lib/api";
import { useAuth } from "../../../lib/store";
import { type Account } from "../../../lib/types";
import {
  ErrorNotice,
  Field,
  Go,
  PageTitle,
  Panel,
} from "../../../components/ui";

export function LoginPage() {
  const [school, setSchool] = useState(useAuth.getState().school);
  const navigate = useNavigate();
  const location = useLocation();
  const token = useAuth((state) => state.token);
  const setSession = useAuth((state) => state.setSession);
  const command = useCommand<{ token: string; user: Account }>();
  if (token && !command.isPending && !command.isSuccess) {
    return <Navigate to="/account/profile" replace />;
  }
  return (
    <div className="mx-auto max-w-lg py-6">
      <PageTitle title={t("Account.welcome")} />
      {location.state?.passwordChanged && (
        <p role="status" className="mb-4">
          {t("Account.passwordChanged")}
        </p>
      )}
      <Panel>
        <form
          className="grid gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            if (!school) return;
            const form = new FormData(event.currentTarget);
            const data: Record<string, unknown> = {
              schoolId: school.id,
              studentId: form.get("studentId"),
              password: form.get("password"),
            };
            command.mutate(
              { path: "/auth/login", data },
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
          <SchoolField value={school} onChange={setSchool} />
          <Field
            label={t("Account.studentId")}
            name="studentId"
            autoComplete="username"
            inputMode="numeric"
            pattern="[0-9]{6,20}"
            required
            maxLength={20}
          />
          <Field
            label={t("Account.password")}
            name="password"
            type="password"
            autoComplete="current-password"
            required
            minLength={8}
            maxLength={128}
          />
          <ErrorNotice error={command.error} />
          <M3eButton
            variant="filled"
            type="submit"
            disabled={command.isPending || !school}
          >
            {command.isPending ? t("Account.submitting") : t("Account.login")}
          </M3eButton>
        </form>
      </Panel>
      <div className="mt-5 flex items-center justify-center gap-2">
        <span className="muted text-sm">{t("Account.noAccount")}</span>
        <Go to="/account/register" variant="text">
          {t("Account.createAccount")}
        </Go>
      </div>
      <Panel className="mt-7 selectable-text">
        <h2 className="mb-3 text-sm font-semibold">
          {t("Account.demoAccounts")}
        </h2>
        <p className="muted text-sm leading-7">
          {school?.id === 1 && (
            <>
              {t("Account.demoStudent")}
              <br />
              {t("Account.demoLeader")}
              <br />
            </>
          )}
          {t("Account.demoAdmin")}
          <br />
          {t("Account.demoPassword")}
        </p>
      </Panel>
    </div>
  );
}
