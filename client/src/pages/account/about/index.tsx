import { version } from "../../../../package.json";
import { Icon, PageTitle, Panel } from "../../../components/ui";
import { t } from "../../../i18n";

export function AppInfoPage() {
  return (
    <div className="max-w-2xl">
      <PageTitle title={t("AppInfo.title")} />
      <Panel>
        <div className="flex items-center gap-4">
          <div className="brand-mark">
            <Icon name="diversity_3" />
          </div>
          <h2 className="text-lg font-semibold sm:text-xl">{t("App.brand")}</h2>
        </div>
        <p className="muted mt-4 text-sm">{t("AppInfo.description")}</p>
        <dl className="border-outline-variant mt-5 flex flex-wrap justify-between gap-x-4 gap-y-2 border-t pt-4 text-sm">
          <dt className="muted">{t("AppInfo.version")}</dt>
          <dd className="selectable-text m-0 font-medium">{version}</dd>
        </dl>
      </Panel>
    </div>
  );
}
