import { invoke, isTauri } from "@tauri-apps/api/core";
import {
  isPermissionGranted,
  requestPermission,
} from "@tauri-apps/plugin-notification";
import { useQuery } from "@tanstack/react-query";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { t } from "../i18n";
import { api, get } from "./api";
import { messageText } from "./messageText";
import { useAuth } from "./store";
import type { Message } from "./types";

const recentMessageAge = 24 * 60 * 60 * 1000;
// A message can commit after a poll even though its creation time precedes it.
const overlap = 2 * 60 * 1000;

type NotificationBatch = { items: Message[]; checkedAt: number };
type Preference = {
  enabledAt: number;
  checkedBySchool: Record<number, number>;
  delivered: Record<number, number>;
};

export const useSystemNotifications = create<{
  accounts: Record<number, Preference | undefined>;
  setPreference: (userId: number, preference?: Preference) => void;
}>()(
  persist(
    (set) => ({
      accounts: {},
      setPreference: (userId, preference) =>
        set(({ accounts }) => ({
          accounts: { ...accounts, [userId]: preference },
        })),
    }),
    { name: "ccc-system-notifications" },
  ),
);

export async function enableSystemNotifications(userId: number) {
  if (
    !(await isPermissionGranted()) &&
    (await requestPermission()) !== "granted"
  )
    return false;

  const { checkedAt } = await get<NotificationBatch>("/messages/notifications");
  if (useAuth.getState().user?.id === userId) {
    useSystemNotifications.getState().setPreference(userId, {
      enabledAt: checkedAt,
      checkedBySchool: {},
      delivered: {},
    });
  }
  return true;
}

async function syncNotifications(
  userId: number,
  schoolId: number,
  signal: AbortSignal,
) {
  const preference = useSystemNotifications.getState().accounts[userId];
  if (!preference || !(await isPermissionGranted())) return null;

  const currentPreference = () => {
    const current = useSystemNotifications.getState().accounts[userId];
    return current?.enabledAt === preference.enabledAt ? current : undefined;
  };
  const isCurrent = () => {
    const { user, school } = useAuth.getState();
    return (
      !signal.aborted &&
      user?.id === userId &&
      school?.id === schoolId &&
      currentPreference()
    );
  };
  if (!isCurrent()) return null;

  const since = Math.max(
    preference.enabledAt,
    (preference.checkedBySchool[schoolId] ?? 0) - overlap,
  );
  const {
    data: { items, checkedAt },
  } = await api.get<NotificationBatch>("/messages/notifications", {
    params: { since },
    signal,
  });
  const pending = items.filter(({ id }) => !currentPreference()?.delivered[id]);
  const groups =
    pending.length > 3 ? [pending] : pending.reverse().map((item) => [item]);
  const { setPreference } = useSystemNotifications.getState();
  for (const group of groups) {
    if (!isCurrent()) return null;
    const options =
      group.length === 1
        ? messageText(group[0])
        : {
            title: t("notifications.summary.title"),
            body: t("notifications.summary.content"),
          };

    // Await the plugin command before recording delivery. The JS convenience
    // function sendNotification returns void and hides IPC errors.
    await invoke("plugin:notification|notify", { options });
    const current = currentPreference();
    if (!current) return null;
    setPreference(userId, {
      ...current,
      delivered: {
        ...current.delivered,
        ...Object.fromEntries(
          group.map(({ id, createdAt }) => [id, Date.parse(createdAt)]),
        ),
      },
    });
  }

  const current = currentPreference();
  if (current && isCurrent()) {
    const delivered = Object.fromEntries(
      Object.entries(current.delivered).filter(
        ([, time]) => time >= checkedAt - recentMessageAge,
      ),
    );
    setPreference(userId, {
      ...current,
      checkedBySchool: { ...current.checkedBySchool, [schoolId]: checkedAt },
      delivered,
    });
  }
  return null;
}

export function useSyncSystemNotifications(
  userId: number | undefined,
  schoolId: number | undefined,
  signedIn: boolean,
) {
  const enabledAt = useSystemNotifications((state) =>
    userId ? state.accounts[userId]?.enabledAt : undefined,
  );
  useQuery({
    queryKey: ["system-notifications", userId, schoolId, enabledAt],
    queryFn: ({ signal }) => syncNotifications(userId!, schoolId!, signal),
    enabled:
      isTauri() &&
      signedIn &&
      !!userId &&
      !!schoolId &&
      enabledAt !== undefined,
    refetchInterval: 15000,
    refetchIntervalInBackground: true,
    staleTime: 0,
  });
}
