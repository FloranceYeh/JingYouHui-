import { t } from "../../../i18n";
import { AccountSecurity } from "./AccountSecurity";
import { SystemNotificationSettings } from "./SystemNotificationSettings";
import { useId } from "react";
import { useNavigate } from "react-router-dom";
import { M3eButton } from "@m3e/react/button";
import { M3eSwitch } from "@m3e/react/switch";
import { isTauri } from "@tauri-apps/api/core";
import {
  M3eSlider,
  M3eSliderThumb,
  type M3eSliderThumbElement,
} from "@m3e/react/slider";
import { queryClient, useCommand } from "../../../lib/api";
import { useAuth, useClipboardAccess, useTheme } from "../../../lib/store";
import {
  ErrorNotice,
  PageTitle,
  Panel,
  SelectField,
} from "../../../components/ui";

const textSizes = [
  { value: "small", label: "Account.smallText" },
  { value: "smaller", label: "Account.smallerText" },
  { value: "standard", label: "Account.standardText" },
  { value: "larger", label: "Account.largerText" },
  { value: "large", label: "Account.largeText" },
] as const;

const densities = [
  { value: "mostCompact", label: "Account.mostCompactDensity" },
  { value: "moreCompact", label: "Account.moreCompactDensity" },
  { value: "compact", label: "Account.compactDensity" },
  { value: "standard", label: "Account.standardDensity" },
  { value: "comfortable", label: "Account.comfortableDensity" },
] as const;

function AppearanceSlider<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const labelId = useId();
  const defaultIndex = options.findIndex(
    (option) => option.value === "standard",
  );
  const selectedIndex = options.findIndex((option) => option.value === value);
  const index = selectedIndex === -1 ? defaultIndex : selectedIndex;
  const selectedLabel = t(options[index].label);

  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span id={labelId}>{label}</span>
        <span className="muted" aria-hidden="true">
          {selectedLabel}
        </span>
      </div>
      <M3eSlider
        className="block w-full [--m3e-slider-min-width:0px]"
        min={-defaultIndex}
        max={options.length - 1 - defaultIndex}
        step={1}
        discrete
      >
        <M3eSliderThumb
          aria-labelledby={labelId}
          aria-valuetext={selectedLabel}
          value={index - defaultIndex}
          onInput={(event) => {
            const thumb = event.currentTarget as M3eSliderThumbElement;
            const option =
              thumb.value === null
                ? undefined
                : options[thumb.value + defaultIndex];
            if (option) onChange(option.value);
          }}
        />
      </M3eSlider>
    </div>
  );
}

export function SettingsPage() {
  const { allowed, setAllowed } = useClipboardAccess();
  const user = useAuth((state) => state.user);
  const scheme = useTheme((state) => state.scheme);
  const setScheme = useTheme((state) => state.setScheme);
  const textSize = useTheme((state) => state.textSize);
  const setTextSize = useTheme((state) => state.setTextSize);
  const density = useTheme((state) => state.density);
  const setDensity = useTheme((state) => state.setDensity);
  const command = useCommand();
  const navigate = useNavigate();
  return (
    <div className="mx-auto max-w-xl">
      <PageTitle title={t("Account.settingsTitle")} />
      <Panel>
        <h2 className="mb-5 text-lg font-medium">{t("Account.appearance")}</h2>
        <div className="grid gap-(--content-gap)">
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
          <AppearanceSlider
            label={t("Account.textSize")}
            value={textSize}
            onChange={setTextSize}
            options={textSizes}
          />
          <AppearanceSlider
            label={t("Account.pageDensity")}
            value={density}
            onChange={setDensity}
            options={densities}
          />
        </div>
      </Panel>
      <Panel className="mt-6">
        <div className="flex items-center justify-between gap-3">
          <h2 id="clipboard-access-label" className="text-lg font-medium">
            {t("ui.clipboardAccess")}
          </h2>
          <M3eSwitch
            aria-labelledby="clipboard-access-label"
            checked={allowed === true}
            onBeforeInput={(event) => {
              event.preventDefault();
              setAllowed(!allowed);
            }}
          />
        </div>
      </Panel>
      {isTauri() && user && (
        <div className="mt-6">
          <SystemNotificationSettings userId={user.id} key={user.id} />
        </div>
      )}
      {user?.sharedDemo === false && (
        <div className="mt-6">
          <AccountSecurity />
        </div>
      )}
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
