import { useId, useState } from "react";
import { M3eSwitch } from "@m3e/react/switch";
import { t } from "../../../i18n";
import { Panel } from "../../../components/ui";
import {
  enableSystemNotifications,
  useSystemNotifications,
} from "../../../lib/systemNotifications";

export function SystemNotificationSettings({ userId }: { userId: number }) {
  const labelId = useId();
  const statusId = useId();
  const enabled = useSystemNotifications((state) => !!state.accounts[userId]);
  const setPreference = useSystemNotifications((state) => state.setPreference);
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState("");

  async function toggle() {
    setStatus("");
    if (enabled) {
      setPreference(userId, null);
      return;
    }
    setPending(true);
    try {
      if (!(await enableSystemNotifications(userId)))
        setStatus(t("Account.systemNotificationDenied"));
    } catch {
      setStatus(t("Account.systemNotificationError"));
    } finally {
      setPending(false);
    }
  }

  return (
    <Panel>
      <div className="flex items-center justify-between gap-3">
        <h2 id={labelId} className="text-lg font-medium">
          {t("Account.systemNotifications")}
        </h2>
        <M3eSwitch
          aria-labelledby={labelId}
          aria-describedby={status ? statusId : undefined}
          checked={enabled}
          disabled={pending}
          onBeforeInput={(event) => {
            event.preventDefault();
            void toggle();
          }}
        />
      </div>
      <div id={statusId} role="status" className="muted text-sm">
        {status}
      </div>
    </Panel>
  );
}
