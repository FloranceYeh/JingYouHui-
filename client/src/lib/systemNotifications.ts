import { invoke, isTauri } from "@tauri-apps/api/core";
import {
  isPermissionGranted,
  requestPermission,
  type Options,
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
const notificationPlatform = import.meta.env.TAURI_ENV_PLATFORM;

type NotificationBatch = { items: Message[]; checkedAt: number };
type Preference = {
  enabledAt: number;
  checkedBySchool: Record<number, number>;
  delivered: Record<number, number>;
};

export const useSystemNotifications = create<{
  accounts: Record<number, Preference | null | undefined>;
  setPreference: (userId: number, preference: Preference | null) => void;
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

const enableRequests = new Map<string, Promise<boolean>>();

export function enableSystemNotifications(userId: number) {
  const { token, user } = useAuth.getState();
  if (!token || user?.id !== userId) return Promise.resolve(false);
  const pending = enableRequests.get(token);
  if (pending) return pending;
  const request = requestSystemNotifications(userId, token).finally(() => {
    enableRequests.delete(token);
  });
  enableRequests.set(token, request);
  return request;
}

async function requestSystemNotifications(userId: number, token: string) {
  const startedDisabled =
    useSystemNotifications.getState().accounts[userId] === null;
  const canEnable = () => {
    const session = useAuth.getState();
    return (
      session.user?.id === userId &&
      session.token === token &&
      (startedDisabled ||
        useSystemNotifications.getState().accounts[userId] !== null)
    );
  };
  if (
    !(await isPermissionGranted()) &&
    (await requestPermission()) !== "granted"
  )
    return false;

  if (!canEnable()) return false;
  const preference = useSystemNotifications.getState().accounts[userId];
  if (preference) return true;

  const { checkedAt } = await get<NotificationBatch>("/messages/notifications");
  if (!canEnable()) return false;
  useSystemNotifications.getState().setPreference(userId, {
    enabledAt: checkedAt,
    checkedBySchool: {},
    delivered: {},
  });
  return true;
}

const notificationDetailFields: Record<string, readonly string[]> = {
  "notifications.admissionReview": ["name", "teamworkAnswer"],
  "notifications.competitionReview": ["organizer", "description"],
  "notifications.recruitReview": ["description", "requireText"],
  "notifications.applicationReceived": ["intro", "advantage"],
};

function expandedNotificationBody(message: Message, body: string) {
  const fields = notificationDetailFields[message.templateKey ?? ""] ?? [];
  const details = fields.flatMap((field) => {
    const value = message.templateParams?.[field];
    return typeof value === "string" && value.trim()
      ? [t("notifications.details." + field, { value })]
      : [];
  });
  return [body, ...details].join("\n\n");
}

function notificationOptions(messages: Message[]): Options {
  const grouped = messages.length > 1;
  const { title, body } = grouped
    ? {
        title: t("notifications.summary.title"),
        body: t("notifications.summary.content"),
      }
    : messageText(messages[0]);

  if (notificationPlatform !== "android" && notificationPlatform !== "ios") {
    return { title, body };
  }

  const expandedBody = grouped
    ? [
        ...messages.slice(0, 3).map((message) => {
          const text = messageText(message);
          return `${text.title}\n${expandedNotificationBody(message, text.body)}`;
        }),
        body,
      ].join("\n\n")
    : expandedNotificationBody(messages[0], body);

  return notificationPlatform === "android"
    ? { title, body, largeBody: expandedBody }
    : { title, body: expandedBody };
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

    // Await the plugin command before recording delivery. The JS convenience
    // function sendNotification returns void and hides IPC errors.
    await invoke("plugin:notification|notify", {
      options: notificationOptions(group),
    });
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
