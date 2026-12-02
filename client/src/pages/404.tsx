import { t } from "../i18n";
import { Empty, Go } from "../components/ui";

export function NotFoundPage() {
  return (
    <Empty title={t("App.notFound")} icon="travel_explore">
      <Go to="/" variant="tonal">
        {t("App.backHome")}
      </Go>
    </Empty>
  );
}
