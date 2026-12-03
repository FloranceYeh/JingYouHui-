import { t } from "../../../i18n";
import { useQuery } from "@tanstack/react-query";
import { get } from "../../../lib/api";
import { useAuth } from "../../../lib/store";
import {
  canManage,
  type Competition,
  type Page,
  type Recruit,
} from "../../../lib/types";
import { ErrorNotice, Go, PageTitle, Panel } from "../../../components/ui";

export function AdminDashboard() {
  const school = useAuth((state) => state.school?.name);
  const user = useAuth((state) => state.user);
  const admissions = useQuery({
    enabled: canManage(user, "ADMISSIONS"),
    queryKey: ["admin", "pending-admissions"],
    queryFn: () =>
      get<Page<unknown>>("/admin/admissions", {
        status: "PENDING",
        pageSize: 1,
      }),
  });
  const competitions = useQuery({
    enabled: canManage(user, "COMPETITION_REVIEW"),
    queryKey: ["admin", "pending-events"],
    queryFn: () =>
      get<Page<Competition>>("/admin/competitions", {
        status: "PENDING",
        pageSize: 1,
      }),
  });
  const recruits = useQuery({
    enabled: canManage(user, "RECRUITS"),
    queryKey: ["admin", "pending-recruits"],
    queryFn: () =>
      get<Page<Recruit>>("/admin/recruits", {
        reviewStatus: "PENDING",
        pageSize: 1,
      }),
  });
  return (
    <>
      <PageTitle title={t("Admin.title")} />
      {school && <p className="mb-4 font-medium">{school}</p>}
      <ErrorNotice
        error={admissions.error || competitions.error || recruits.error}
      />
      <div className="grid max-w-5xl gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {canManage(user, "ADMISSIONS") && (
          <Panel>
            <h2 className="text-lg font-medium">
              {t("Admission.pendingCount")}
            </h2>
            <p className="my-6 text-5xl font-semibold">
              {admissions.data?.total ?? "—"}
            </p>
            <Go to="/admin/admissions" variant="tonal">
              {t("Admission.reviewTitle")}
            </Go>
          </Panel>
        )}
        {canManage(user, "COMPETITION_REVIEW") && (
          <Panel>
            <h2 className="text-lg font-medium">{t("Admin.pendingEvents")}</h2>
            <p className="my-6 text-5xl font-semibold">
              {competitions.data?.total ?? "—"}
            </p>
            <Go to="/admin/competitions?status=PENDING" variant="tonal">
              {t("Admin.reviewEvents")}
            </Go>
          </Panel>
        )}
        {canManage(user, "RECRUITS") && (
          <Panel>
            <h2 className="text-lg font-medium">
              {t("Admin.pendingRecruits")}
            </h2>
            <p className="my-6 text-5xl font-semibold">
              {recruits.data?.total ?? "—"}
            </p>
            <Go to="/admin/recruits" variant="tonal">
              {t("Admin.reviewRecruits")}
            </Go>
          </Panel>
        )}
      </div>
    </>
  );
}
