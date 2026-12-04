import { useQuery } from "@tanstack/react-query";
import { ErrorNotice, Go } from "../../../components/ui";
import { get } from "../../../lib/api";
import { useAuth } from "../../../lib/store";
import type { Page } from "../../../lib/types";

export function PendingCount({ to, label }: { to: string; label: string }) {
  const schoolId = useAuth((state) => state.school?.id);
  const result = useQuery({
    queryKey: ["admin", "pending-count", schoolId, to],
    queryFn: () =>
      get<Page<unknown>>(to, {
        [to === "/admin/recruits" ? "reviewStatus" : "status"]: "PENDING",
        pageSize: 1,
      }),
  });
  return (
    <>
      <Go
        to={to === "/admin/competitions" ? to + "?status=PENDING" : to}
        variant="tonal"
      >
        {label}{" "}
        <strong className="ms-1 tabular-nums">
          {result.data?.total ?? "—"}
        </strong>
      </Go>
      <ErrorNotice error={result.error} />
    </>
  );
}
