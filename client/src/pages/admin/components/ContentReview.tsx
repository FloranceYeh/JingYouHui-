import { t } from "../../../i18n";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { M3eButton } from "@m3e/react/button";
import { useAuth } from "../../../lib/store";
import { canManage } from "../../../lib/types";
import { get, useCommand } from "../../../lib/api";
import { EventPoster } from "../../../components/EventPoster";
import { EventFollowButton } from "../../../components/EventFollowButton";
import {
  date,
  type Competition,
  type Page,
  type Recruit,
  type Team,
} from "../../../lib/types";
import {
  Empty,
  ErrorNotice,
  Field,
  Go,
  Loading,
  Pager,
  PageTitle,
  Panel,
  SelectField,
  Status,
  Tags,
} from "../../../components/ui";

export function AdminReviewPage({ recruits = false }: { recruits?: boolean }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const status = searchParams.get("status") ?? (recruits ? "PENDING" : "");
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(1);
  const [reasons, setReasons] = useState<Record<number, string>>({});
  const command = useCommand();
  const user = useAuth((state) => state.user);
  const canReview = canManage(
    user,
    recruits ? "RECRUITS" : "COMPETITION_REVIEW",
  );
  const kind = recruits ? "recruits" : "competitions";
  const result = useQuery({
    queryKey: ["admin", kind, status, page, keyword],
    queryFn: () =>
      get<Page<Competition | (Recruit & { team: Team })>>("/admin/" + kind, {
        page,
        keyword: keyword || undefined,
        [recruits ? "reviewStatus" : "status"]: status || undefined,
      }),
  });
  return (
    <div className="grid max-w-4xl gap-4">
      <PageTitle
        title={recruits ? t("Admin.recruitTitle") : t("Admin.eventTitle")}
      />
      {!recruits && (
        <Field
          type="search"
          maxLength={100}
          label={t("Discover.searchEvents")}
          value={keyword}
          onChange={(e) => {
            setKeyword(e.target.value);
            setPage(1);
          }}
        />
      )}
      <SelectField
        label={t("Admin.status")}
        value={status}
        onChange={(value) => {
          setSearchParams({ status: value }, { replace: true });
          setPage(1);
        }}
        options={[
          { value: "", label: t("Admin.all") },
          { value: "PENDING", label: t("Admin.pending") },
          { value: "APPROVED", label: t("Admin.approved") },
          { value: "REJECTED", label: t("Admin.rejected") },
          ...(!recruits
            ? [{ value: "OFFLINE", label: t("Admin.offline") }]
            : []),
        ]}
      />
      <ErrorNotice error={result.error || command.error} />
      {result.isPending ? (
        <Loading />
      ) : result.data?.items.length ? (
        <>
          {result.data.items.map((item) => {
            const recruit = "team" in item ? item : null;
            const event = !recruit
              ? (item as Competition)
              : recruit.team.competition;
            const team = recruit?.team;
            const reviewStatus = recruit?.reviewStatus ?? event.status;
            return (
              <Panel key={item.id}>
                {!recruit && <EventPoster event={event} />}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="selectable-text text-xl font-semibold">
                    {team?.name ?? event.name}
                  </h2>
                  <div className="flex items-center gap-2">
                    {!recruit && <EventFollowButton event={event} />}
                    <Status value={reviewStatus} />
                  </div>
                </div>
                <p className="muted my-3 text-sm">
                  {t("Admin.eventDeadline", {
                    organizer: team
                      ? event.name + " · " + team.leader.name
                      : event.organizer,
                    date: date(event.signEnd),
                  })}
                </p>
                <p className="selectable-text mb-4 whitespace-pre-wrap leading-7">
                  {team?.description ?? event.description}
                </p>
                {team && (
                  <div className="mb-4">
                    <Tags values={team.needSkills} />
                    <p className="muted selectable-text mt-3 text-sm">
                      {team.requireText}
                    </p>
                  </div>
                )}
                {canReview && (
                  <Field
                    label={t("Admin.reason")}
                    value={reasons[item.id] ?? ""}
                    maxLength={500}
                    onChange={(input) =>
                      setReasons({ ...reasons, [item.id]: input.target.value })
                    }
                  />
                )}
                <div className="mt-4 flex flex-wrap gap-3">
                  {!recruit && canManage(user, "COMPETITION_EDIT") && (
                    <Go
                      to={"/admin/competitions/" + item.id + "/edit"}
                      variant="tonal"
                    >
                      {t("Admin.editEvent")}
                    </Go>
                  )}
                  {canReview &&
                    [
                      {
                        decision: "APPROVE",
                        label: t("Admin.approve"),
                        variant: "filled",
                      },
                      {
                        decision: "REJECT",
                        label: t("Admin.reject"),
                        variant: "outlined",
                      },
                      {
                        decision: "OFFLINE",
                        label: t("Admin.takeOffline"),
                        variant: "text",
                      },
                    ]
                      .filter(
                        (action) =>
                          action.decision !== "APPROVE" ||
                          reviewStatus !== "APPROVED",
                      )
                      .map((action) => (
                        <M3eButton
                          key={action.decision}
                          variant={
                            action.variant as "filled" | "outlined" | "text"
                          }
                          disabled={
                            command.isPending ||
                            (action.decision !== "APPROVE" &&
                              !reasons[item.id]?.trim())
                          }
                          onClick={() =>
                            command.mutate({
                              path: "/admin/" + kind + "/" + item.id + "/audit",
                              method: "PATCH",
                              data: {
                                decision: action.decision,
                                reason: reasons[item.id] || undefined,
                              },
                            })
                          }
                        >
                          {action.label}
                        </M3eButton>
                      ))}
                </div>
              </Panel>
            );
          })}
          <Pager
            page={page}
            total={result.data.total}
            pageSize={12}
            setPage={setPage}
          />
        </>
      ) : (
        !result.error && <Empty title={t("Admin.empty")} icon="task_alt" />
      )}
    </div>
  );
}
