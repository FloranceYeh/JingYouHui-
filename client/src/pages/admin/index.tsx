import { SectionNavigation } from "../../components/SectionNavigation";
import { Empty, PageTitle } from "../../components/ui";
import { t } from "../../i18n";
import { useAuth } from "../../lib/store";
import { canManage } from "../../lib/types";
import { adminSections } from "./sections";
import { PendingCount } from "./components/PendingCount";

export function AdminPage() {
  const user = useAuth((state) => state.user);
  const sections = adminSections.filter(({ permissions }) =>
    canManage(user, ...permissions),
  );
  const counts = sections.flatMap(({ to, pending }) =>
    pending && canManage(user, pending.permission)
      ? [<PendingCount key={to} to={to} label={t(pending.label)} />]
      : [],
  );
  return (
    <div className="mx-auto grid max-w-2xl gap-(--content-gap)">
      <PageTitle title={t("Admin.title")} />
      {counts.length > 0 && (
        <section
          aria-label={t("App.overview")}
          className="flex flex-wrap gap-2"
        >
          {counts}
        </section>
      )}
      {sections.length ? (
        <SectionNavigation
          label={t("App.adminNavigation")}
          items={sections.map(({ to, label, icon }) => ({
            to,
            label: t(label),
            icon,
          }))}
        />
      ) : (
        <Empty title={t("Admin.noSections")} />
      )}
    </div>
  );
}
