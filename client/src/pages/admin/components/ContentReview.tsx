import { t } from "../../../i18n";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { M3eButton } from "@m3e/react/button";
import { get, useCommand } from "../../../lib/api";
import { EventPoster } from "../../../components/EventPoster";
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
  Loading,
  Pager,
  PageTitle,
  Panel,
  SelectField,
  Status,
  Tags,
} from "../../../components/ui";

export function AdminReviewPage({ recruits = false }: { recruits?: boolean }) {
  const [status, setStatus] = useState("PENDING");
  const [page, setPage] = useState(1);
  const [reasons, setReasons] = useState<Record<number, string>>({});
  const command = useCommand();
  const kind = recruits ? "recruits" : "competitions";
  const result = useQuery({
    queryKey: ["admin", kind, status, page],
    queryFn: () =>
      get<Page<Competition | (Recruit & { team: Team })>>("/admin/" + kind, {
        page,
        [recruits ? "reviewStatus" : "status"]: status || undefined,
      }),
  });
  return (
    <>
      <PageTitle
        title={recruits ? t("Admin.recruitTitle") : t("Admin.eventTitle")}
      />
      <div className="mb-6 max-w-xs">
        <SelectField
          label={t("Admin.status")}
          value={status}
          onChange={(value) => {
            setStatus(value);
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
      </div>
      <ErrorNotice error={result.error || command.error} />
      {result.isPending ? (
        <Loading />
      ) : result.data?.items.length ? (
        <>
          <div className="grid max-w-4xl gap-4">
            {result.data.items.map((item) => {
              const recruit = "team" in item ? item : null;
              const event = !recruit
                ? (item as Competition)
                : recruit.team.competition;
              const team = recruit?.team;
              return (
                <Panel key={item.id}>
                  {!recruit && <EventPoster event={event} />}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="selectable-text text-xl font-semibold">
                      {team?.name ?? event.name}
                    </h2>
                    <Status value={recruit?.reviewStatus ?? event.status} />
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
                  <Field
                    label={t("Admin.reason")}
                    value={reasons[item.id] ?? ""}
                    maxLength={500}
                    onChange={(input) =>
                      setReasons({ ...reasons, [item.id]: input.target.value })
                    }
                  />
                  <div className="mt-4 flex flex-wrap gap-3">
                    {[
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
                    ].map((action) => (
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
          </div>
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
    </>
  );
}
