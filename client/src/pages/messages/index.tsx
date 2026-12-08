import { t } from "../../i18n";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { M3eButton } from "@m3e/react/button";
import { M3eIconButton } from "@m3e/react/icon-button";
import { M3eSwipeReveal, M3eSwipeRevealGroup } from "@m3e/react/swipe-reveal";
import { isTauri } from "@tauri-apps/api/core";
import { get, useCommand } from "../../lib/api";
import { useAuth } from "../../lib/store";
import { messageText } from "../../lib/messageText";
import {
  enableSystemNotifications,
  useSystemNotifications,
} from "../../lib/systemNotifications";
import { date, type Message, type Page } from "../../lib/types";
import {
  Empty,
  ErrorNotice,
  Go,
  Icon,
  Loading,
  Pager,
  PageTitle,
  Panel,
} from "../../components/ui";

function relatedPath(message: Message) {
  switch (message.targetType) {
    case "admissionReview":
      return "/admin/admissions";
    case "competitionReview":
      return "/admin/competitions?status=PENDING";
    case "recruitReview":
      return "/admin/recruits?status=PENDING";
    case "teamManagement":
      return "/teams/" + message.relatedId + "/manage";
  }
  if (message.type === "COMPETITION_FOLLOW" && message.relatedId)
    return (
      (message.targetType === "team" ? "/teams/" : "/events/") +
      message.relatedId
    );
  if (
    message.type === "APPLY" ||
    message.targetType === "team" ||
    message.targetType === "recruit"
  )
    return "/account/my-teams";
  return message.targetType === "competition"
    ? "/events"
    : "/account/applications";
}

function dismissMessage(event: Event) {
  if (event.currentTarget instanceof HTMLElement)
    event.currentTarget.closest("m3e-swipe-reveal")?.dismiss("trailing");
}

function SystemNotificationControl({ userId }: { userId: number }) {
  const enabled = useSystemNotifications((state) => !!state.accounts[userId]);
  const setPreference = useSystemNotifications((state) => state.setPreference);
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState("");

  async function toggle() {
    setStatus("");
    if (enabled) {
      setPreference(userId);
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
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <M3eButton variant="outlined" disabled={pending} onClick={toggle}>
        {t(
          enabled
            ? "Account.disableSystemNotifications"
            : "Account.enableSystemNotifications",
        )}
      </M3eButton>
      <span role="status" className="muted text-sm">
        {status}
      </span>
    </div>
  );
}

export function MessagesPage() {
  const user = useAuth((state) => state.user)!;
  const schoolId = useAuth((state) => state.school?.id);
  const [page, setPage] = useState(1);
  const pageSize = 12;
  const command = useCommand();
  const result = useQuery({
    queryKey: ["messages", user.id, schoolId, page],
    queryFn: () => get<Page<Message>>("/messages", { page, pageSize }),
    refetchInterval: 15000,
  });
  const lastPage = result.data
    ? Math.max(1, Math.ceil(result.data.total / pageSize))
    : page;

  useEffect(() => {
    if (page > lastPage) setPage(lastPage);
  }, [lastPage, page]);

  return (
    <>
      <PageTitle title={t("Account.messagesTitle")} />
      {isTauri() && (
        <SystemNotificationControl userId={user.id} key={user.id} />
      )}
      <ErrorNotice error={result.error || command.error} />
      {result.isPending || page > lastPage ? (
        <Loading />
      ) : result.data?.items.length ? (
        <>
          <M3eSwipeRevealGroup dismissible="trailing">
            <div className="grid max-w-3xl gap-3">
              {result.data.items.map((message) => {
                const { title, body } = messageText(message);
                return (
                  <M3eSwipeReveal
                    key={message.id}
                    onDismiss={(event) => {
                      if (command.isPending) {
                        event.preventDefault();
                        return;
                      }
                      const row =
                        event.currentTarget as HTMLElementTagNameMap["m3e-swipe-reveal"];
                      command.mutate(
                        { path: "/messages/" + message.id, method: "DELETE" },
                        { onError: () => row.restore() },
                      );
                    }}
                  >
                    <M3eIconButton
                      slot="trailing"
                      variant="tonal"
                      aria-label={t("Account.deleteMessage")}
                      disabled={command.isPending}
                      onClick={dismissMessage}
                    >
                      <Icon name="delete" />
                    </M3eIconButton>
                    <Panel>
                      <div className="flex items-start gap-4">
                        <span className="message-icon">
                          <Icon
                            name={
                              message.type === "COMPETITION_FOLLOW"
                                ? "notifications_active"
                                : message.type === "APPLY"
                                  ? "person_add"
                                  : message.type === "AUDIT_RESULT" ||
                                      message.type === "SYSTEM"
                                    ? "fact_check"
                                    : "groups"
                            }
                          />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h2 className="font-semibold">
                              {title}{" "}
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
                          <p className="muted mt-2 text-sm leading-7">{body}</p>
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
                            <Go to={relatedPath(message)} variant="text">
                              {t("Account.viewRelated")}
                            </Go>
                          </div>
                        </div>
                      </div>
                    </Panel>
                  </M3eSwipeReveal>
                );
              })}
            </div>
          </M3eSwipeRevealGroup>
          <Pager
            page={page}
            total={result.data.total}
            pageSize={pageSize}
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
