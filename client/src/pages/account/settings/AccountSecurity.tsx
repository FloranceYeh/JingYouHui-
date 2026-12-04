import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { M3eButton } from "@m3e/react/button";
import { Field, Panel } from "../../../components/ui";
import { t } from "../../../i18n";
import { api, errorMessage, queryClient } from "../../../lib/api";
import { useAuth } from "../../../lib/store";

export function AccountSecurity() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function change(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    setError("");
    setNotice("");
    if (data.newPassword !== data.confirmPassword) {
      setError(t("validation.passwordConfirmation"));
      return;
    }
    setBusy(true);
    try {
      await api.post("/auth/password", data);
      form.reset();
      useAuth.getState().clear();
      queryClient.clear();
      navigate("/account/login", {
        replace: true,
        state: { passwordChanged: true },
      });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }
  async function signOutOthers() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api.post("/auth/logout-others");
      setNotice(t("Account.othersSignedOut"));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Panel>
      <h2 className="mb-2 text-lg font-medium">{t("Account.security")}</h2>
      <p className="muted mb-5 text-sm">{t("Account.passwordHint")}</p>
      <form className="grid gap-4" onSubmit={change}>
        <Field
          name="currentPassword"
          label={t("Account.currentPassword")}
          type="password"
          autoComplete="current-password"
          minLength={8}
          maxLength={128}
          required
        />
        <Field
          name="newPassword"
          label={t("Account.newPassword")}
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={128}
          required
        />
        <Field
          name="confirmPassword"
          label={t("Account.confirmPassword")}
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={128}
          required
        />
        {error && <p role="alert">{error}</p>}
        <div className="flex flex-wrap gap-3">
          <M3eButton type="submit" variant="filled" disabled={busy}>
            {t("Account.changePassword")}
          </M3eButton>
          <M3eButton
            type="button"
            variant="outlined"
            disabled={busy}
            onClick={signOutOthers}
          >
            {t("Account.logoutOthers")}
          </M3eButton>
        </div>
        {notice && <p role="status">{notice}</p>}
      </form>
    </Panel>
  );
}
