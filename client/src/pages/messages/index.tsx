import { t } from "../../i18n";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { M3eButton } from "@m3e/react/button";
import { get, useCommand } from "../../lib/api";
import { useAuth } from "../../lib/store";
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
  if (message.targetType?.toLowerCase() === "exchange" && message.relatedId)
    return "/exchanges/" + message.relatedId;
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

export function MessagesPage() {
  const user = useAuth((state) => state.user)!;
  const schoolId = useAuth((state) => state.school?.id);
  const [page, setPage] = useState(1);
  const command = useCommand();
  const result = useQuery({
    queryKey: ["messages", user.id, schoolId, page],
    queryFn: () => get<Page<Message>>("/messages", { page }),
    refetchInterval: 15000,
  });
  return (
    <>
      <PageTitle title={t("Account.messagesTitle")} />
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
                        message.type === "COMPETITION_FOLLOW"
                          ? "notifications_active"
                          : message.type === "APPLY"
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
                      <Go to={relatedPath(message)} variant="text">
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
