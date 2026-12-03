import { t } from "../../../i18n";
import { AccountSecurity } from "./AccountSecurity";
import { useNavigate } from "react-router-dom";
import { M3eButton } from "@m3e/react/button";
import { queryClient, useCommand } from "../../../lib/api";
import { useAuth, useTheme } from "../../../lib/store";
import {
  ErrorNotice,
  PageTitle,
  Panel,
  SelectField,
} from "../../../components/ui";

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
      <div className="mt-6">
        <AccountSecurity />
      </div>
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
