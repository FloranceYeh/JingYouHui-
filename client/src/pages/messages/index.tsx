import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { M3eCard } from "@m3e/react/card";
import { M3eCheckbox } from "@m3e/react/checkbox";
import { M3eIconButton } from "@m3e/react/icon-button";
import { M3eMenu, M3eMenuItem, M3eMenuTrigger } from "@m3e/react/menu";
import {
  M3eSwipeReveal,
  M3eSwipeRevealGroup,
  type M3eSwipeRevealElement,
} from "@m3e/react/swipe-reveal";
import { isTauri } from "@tauri-apps/api/core";
import { t } from "../../i18n";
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
  Icon,
  Loading,
  Pager,
  PageTitle,
} from "../../components/ui";

function relatedPath(message: Message) {
  if (message.targetType?.toLowerCase() === "exchange" && message.relatedId)
    return "/exchanges/" + message.relatedId;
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

function MessagePreview({ message }: { message: Message }) {
  const { title, body } = messageText(message);
  const icon =
    message.type === "COMPETITION_FOLLOW"
      ? "notifications_active"
      : message.type === "APPLY"
        ? "person_add"
        : message.type === "AUDIT_RESULT" || message.type === "SYSTEM"
          ? "fact_check"
          : "groups";

  return (
    <div className="flex min-w-0 flex-1 items-start gap-4">
      <span className="message-icon">
        <Icon name={icon} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className={message.isRead ? "font-medium" : "font-bold"}>
            {title}{" "}
            {!message.isRead && (
              <span className="text-primary text-xs font-semibold">
                {t("Account.unread")}
              </span>
            )}
          </h2>
          <time className="muted text-xs" dateTime={message.createdAt}>
            {date(message.createdAt)}
          </time>
        </div>
        <p className="muted mt-2 text-sm leading-7 whitespace-pre-wrap">
          {body}
        </p>
      </div>
    </div>
  );
}

export function MessagesPage() {
  const user = useAuth((state) => state.user)!;
  const schoolId = useAuth((state) => state.school?.id);
  const menuId = useId();
  const pendingMenuAction = useRef<(() => void) | null>(null);
  const [page, setPage] = useState(1);
  const [selection, setSelection] = useState<number[] | null>(null);
  const pageSize = 12;
  const command = useCommand();
  const result = useQuery({
    queryKey: ["messages", user.id, schoolId, page],
    queryFn: () => get<Page<Message>>("/messages", { page, pageSize }),
    refetchInterval: 15000,
  });
  const items = result.data?.items ?? [];
  const selecting = selection !== null;
  const selectedIds = items
    .filter(({ id }) => selection?.includes(id))
    .map(({ id }) => id);
  const allSelected = items.length > 0 && selectedIds.length === items.length;
  const lastPage = result.data
    ? Math.max(1, Math.ceil(result.data.total / pageSize))
    : page;

  useEffect(() => {
    if (page > lastPage) {
      setPage(lastPage);
      setSelection((current) => (current === null ? null : []));
    }
  }, [lastPage, page]);

  useEffect(() => {
    if (
      isTauri() &&
      useSystemNotifications.getState().accounts[user.id] !== null
    ) {
      // Settings provides feedback and allows users to retry a failed request.
      void enableSystemNotifications(user.id).catch(() => {});
    }
  }, [user.id]);

  function markRead(message: Message) {
    if (message.isRead) return;
    command.mutate({
      path: "/messages/" + message.id + "/read",
      method: "PATCH",
    });
  }

  function afterMenuCloses(action: () => void) {
    pendingMenuAction.current = action;
  }

  async function runMenuAction(event: Event) {
    const menu = event.currentTarget;
    const action = pendingMenuAction.current;
    if (
      !(menu instanceof HTMLElement) ||
      menu.matches(":popover-open") ||
      !action
    )
      return;
    pendingMenuAction.current = null;
    // The popover remains visible during its closing transition.
    await Promise.allSettled(
      menu.getAnimations().map((animation) => animation.finished),
    );
    if (menu.isConnected) action();
  }

  function applyBatch(action: "read" | "delete") {
    if (!selectedIds.length || command.isPending) return;
    command.mutate(
      {
        path: "/messages/batch",
        method: "PATCH",
        data: { ids: selectedIds, action },
      },
      { onSuccess: () => setSelection(null) },
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle
        title={
          selecting
            ? t("Account.selectedMessageCount", { count: selectedIds.length })
            : t("Account.messagesTitle")
        }
        actions={
          <>
            <M3eIconButton
              aria-label={t("Account.messageActions")}
              disabled={command.isPending || (!selecting && !items.length)}
            >
              <M3eMenuTrigger htmlFor={menuId}>
                <Icon name="more_vert" />
              </M3eMenuTrigger>
            </M3eIconButton>
            <M3eMenu
              id={menuId}
              aria-label={t("Account.messageActions")}
              onToggle={runMenuAction}
            >
              {selecting ? (
                <>
                  <M3eMenuItem
                    disabled={!items.length}
                    onClick={() =>
                      afterMenuCloses(() =>
                        setSelection(
                          allSelected ? [] : items.map(({ id }) => id),
                        ),
                      )
                    }
                  >
                    {t(
                      allSelected
                        ? "Account.clearMessageSelection"
                        : "Account.selectMessagePage",
                    )}
                  </M3eMenuItem>
                  <M3eMenuItem
                    disabled={!selectedIds.length}
                    onClick={() => afterMenuCloses(() => applyBatch("read"))}
                  >
                    {t("Account.batchReadMessages")}
                  </M3eMenuItem>
                  <M3eMenuItem
                    disabled={!selectedIds.length}
                    onClick={() => afterMenuCloses(() => applyBatch("delete"))}
                  >
                    {t("Account.batchDeleteMessages")}
                  </M3eMenuItem>
                  <M3eMenuItem
                    onClick={() => afterMenuCloses(() => setSelection(null))}
                  >
                    {t("Account.exitMessageSelection")}
                  </M3eMenuItem>
                </>
              ) : (
                <M3eMenuItem
                  onClick={() => afterMenuCloses(() => setSelection([]))}
                >
                  {t("Account.selectMessages")}
                </M3eMenuItem>
              )}
            </M3eMenu>
          </>
        }
      />
      <ErrorNotice error={result.error || command.error} />
      {result.isPending || page > lastPage ? (
        <Loading />
      ) : result.data && items.length ? (
        <>
          <M3eSwipeRevealGroup dismissible="trailing">
            <div className="grid gap-3">
              {items.map((message) => {
                const variant = message.isRead ? "outlined" : "filled";
                if (selecting) {
                  return (
                    <M3eCard
                      key={message.id}
                      variant={variant}
                      className="min-w-0"
                    >
                      <label
                        slot="content"
                        className="flex cursor-pointer items-start gap-3"
                      >
                        <M3eCheckbox
                          aria-label={t("Account.selectMessage", {
                            title: messageText(message).title,
                          })}
                          checked={selection.includes(message.id)}
                          disabled={command.isPending}
                          onChange={() =>
                            setSelection((current) =>
                              current?.includes(message.id)
                                ? current.filter((id) => id !== message.id)
                                : [...(current ?? []), message.id],
                            )
                          }
                        />
                        <MessagePreview message={message} />
                      </label>
                    </M3eCard>
                  );
                }
                return (
                  <M3eSwipeReveal
                    key={message.id}
                    className="message-swipe"
                    elastic="trailing"
                    onRevealed={(event) => {
                      if (
                        event.detail.side === "leading" &&
                        !command.isPending
                      ) {
                        (event.currentTarget as M3eSwipeRevealElement).close();
                      }
                    }}
                    onCovered={(event) => {
                      if (event.detail.side === "leading") markRead(message);
                    }}
                    onDismiss={(event) => {
                      if (command.isPending) {
                        event.preventDefault();
                        return;
                      }
                      const row = event.currentTarget as M3eSwipeRevealElement;
                      command.mutate(
                        { path: "/messages/" + message.id, method: "DELETE" },
                        { onError: () => row.restore() },
                      );
                    }}
                  >
                    {!message.isRead && (
                      <M3eIconButton
                        slot="leading"
                        variant="tonal"
                        aria-label={t("Account.markRead")}
                        disabled={command.isPending}
                        onClick={(event) => {
                          const button = event.currentTarget;
                          if (!(button instanceof HTMLElement)) return;
                          const row = button.closest("m3e-swipe-reveal");
                          if (row?.state === "revealed") row.close();
                        }}
                      >
                        <Icon name="done" />
                      </M3eIconButton>
                    )}
                    <M3eIconButton
                      slot="trailing"
                      variant="tonal"
                      aria-label={t("Account.deleteMessage")}
                      disabled={command.isPending}
                      onClick={(event) => {
                        const button = event.currentTarget;
                        if (button instanceof HTMLElement)
                          button
                            .closest("m3e-swipe-reveal")
                            ?.dismiss("trailing");
                      }}
                    >
                      <Icon name="delete" />
                    </M3eIconButton>
                    <Link
                      className="block rounded-xl focus-visible:outline-2 focus-visible:outline-primary"
                      to={relatedPath(message)}
                      draggable={false}
                      onClick={(event) => {
                        if (!event.defaultPrevented) markRead(message);
                      }}
                    >
                      <M3eCard variant={variant} className="block min-w-0">
                        <div slot="content">
                          <MessagePreview message={message} />
                        </div>
                      </M3eCard>
                    </Link>
                  </M3eSwipeReveal>
                );
              })}
            </div>
          </M3eSwipeRevealGroup>
          <p className="muted mt-4 text-center text-sm leading-relaxed">
            {t(
              selecting
                ? "Account.messageSelectionHint"
                : "Account.messageActionsHint",
            )}
          </p>
          <Pager
            page={page}
            total={result.data.total}
            pageSize={pageSize}
            disabled={command.isPending}
            setPage={(next) => {
              setPage(next);
              if (selecting) setSelection([]);
            }}
          />
        </>
      ) : (
        !result.error && (
          <Empty title={t("Account.noMessages")} icon="notifications_none" />
        )
      )}
    </div>
  );
}
