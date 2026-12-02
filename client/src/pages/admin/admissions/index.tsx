import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { M3eButton } from "@m3e/react/button";
import { t } from "../../../i18n";
import { get, useCommand } from "../../../lib/api";
import { date, type AdmissionApplication, type Page } from "../../../lib/types";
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

export function AdmissionReviewPage() {
  const [status, setStatus] = useState("PENDING");
  const [page, setPage] = useState(1);
  const [reasons, setReasons] = useState<Record<number, string>>({});
  const command = useCommand();
  const result = useQuery({
    queryKey: ["admin", "admissions", status, page],
    queryFn: () =>
      get<Page<AdmissionApplication>>("/admin/admissions", {
        page,
        status: status || undefined,
      }),
    placeholderData: keepPreviousData,
  });
  return (
    <>
      <PageTitle
        title={t("Admission.reviewTitle")}
        description={t("Admission.reviewDescription")}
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
          ]}
        />
      </div>
      <ErrorNotice error={result.error || command.error} />
      {result.isPending ? (
        <Loading />
      ) : result.data?.items.length ? (
        <>
          <div className="grid max-w-4xl gap-5">
            {result.data.items.map((application) => (
              <Panel key={application.id}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="selectable-text text-xl font-semibold">
                    {application.name}
                  </h2>
                  <Status value={application.status} />
                </div>
                <dl className="my-5 grid gap-4 sm:grid-cols-2">
                  {[
                    [t("Account.studentId"), application.studentId],
                    [t("Account.college"), application.college],
                    [t("Admission.grade"), application.grade],
                    [t("Account.major"), application.major],
                    [t("Admission.submittedAt"), date(application.createdAt)],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt className="muted text-sm">{label}</dt>
                      <dd className="selectable-text mt-1 break-words">
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>
                <h3 className="mb-3 font-medium">{t("Admission.skills")}</h3>
                <Tags values={application.skillTags} />
                <h3 className="mb-2 mt-5 font-medium">
                  {t("Admission.experience")}
                </h3>
                <p className="selectable-text whitespace-pre-wrap break-words leading-7">
                  {application.competitionExperience}
                </p>
                <h3 className="mb-2 mt-5 font-medium leading-7">
                  {t("Admission.question")}
                </h3>
                <p className="selectable-text whitespace-pre-wrap break-words leading-7">
                  {application.teamworkAnswer}
                </p>
                {application.rejectReason && (
                  <p className="selectable-text mt-5 whitespace-pre-wrap break-words leading-7">
                    {t("Admission.reviewReason", {
                      reason: application.rejectReason,
                    })}
                  </p>
                )}
                {application.status === "PENDING" && (
                  <div className="mt-6">
                    <Field
                      label={t("Admission.reason")}
                      value={reasons[application.id] ?? ""}
                      maxLength={500}
                      onChange={(event) =>
                        setReasons({
                          ...reasons,
                          [application.id]: event.target.value,
                        })
                      }
                    />
                    <div className="mt-4 flex flex-wrap gap-3">
                      {(["APPROVE", "REJECT"] as const).map((decision) => (
                        <M3eButton
                          key={decision}
                          variant={
                            decision === "APPROVE" ? "filled" : "outlined"
                          }
                          disabled={
                            command.isPending ||
                            result.isFetching ||
                            (decision === "REJECT" &&
                              !reasons[application.id]?.trim())
                          }
                          onClick={() =>
                            command.mutate(
                              {
                                path:
                                  "/admin/admissions/" +
                                  application.id +
                                  "/audit",
                                method: "PATCH",
                                data: {
                                  decision,
                                  reason: reasons[application.id] || undefined,
                                },
                              },
                              { onSuccess: () => setPage(1) },
                            )
                          }
                        >
                          {decision === "APPROVE"
                            ? t("Admin.approve")
                            : t("Admin.reject")}
                        </M3eButton>
                      ))}
                    </div>
                  </div>
                )}
              </Panel>
            ))}
          </div>
          <Pager
            page={page}
            total={result.data.total}
            pageSize={result.data.pageSize}
            setPage={setPage}
            disabled={result.isFetching}
          />
        </>
      ) : (
        !result.error && <Empty title={t("Admin.empty")} icon="task_alt" />
      )}
    </>
  );
}
