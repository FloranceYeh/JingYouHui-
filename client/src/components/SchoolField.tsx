import { useQuery } from "@tanstack/react-query";
import { get } from "../lib/api";
import type { School } from "../lib/types";
import { t } from "../i18n";
import { ErrorNotice, SelectField } from "./ui";

export function SchoolField({
  value,
  onChange,
}: {
  value: School | null;
  onChange: (school: School | null) => void;
}) {
  const schools = useQuery({
    queryKey: ["schools"],
    queryFn: () => get<School[]>("/schools"),
  });
  return (
    <div>
      <SelectField
        label={t("School.label")}
        value={String(value?.id ?? "")}
        requiredMessage={t("errors.schoolRequired")}
        options={[
          { value: "", label: t("School.choose") },
          ...(schools.data ?? []).map((school) => ({
            value: String(school.id),
            label: school.name,
          })),
        ]}
        onChange={(id) => {
          const school = schools.data?.find((item) => item.id === Number(id));
          onChange(school ?? null);
        }}
      />
      <ErrorNotice error={schools.error} />
    </div>
  );
}
