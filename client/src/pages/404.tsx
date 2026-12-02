import { t } from "../i18n";
import { Empty, Go, PageTitle } from "../components/ui";

export function NotFoundPage() {
  return (
    <>
      <PageTitle title={t("App.notFound")} />
      <Empty title={null} icon="travel_explore">
        <Go to="/" variant="tonal">
          {t("App.backHome")}
        </Go>
      </Empty>
    </>
  );
}
