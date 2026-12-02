import { version } from "../../../../package.json";
import { Icon, PageTitle, Panel } from "../../../components/ui";
import { t } from "../../../i18n";

export function AppInfoPage() {
  return (
    <div className="detail-page max-w-xl">
      <PageTitle title={t("AppInfo.title")} />
      <Panel className="detail-card" variant="filled">
        <div className="flex flex-col items-center gap-3 py-4 text-center sm:py-6">
          <div className="bg-primary-container text-on-primary-container grid size-16 place-items-center rounded-[20px] [--m3e-icon-size:32px]">
            <Icon name="diversity_3" />
          </div>
          <h2 className="selectable-text text-xl font-semibold sm:text-2xl">
            {t("App.brand")}
          </h2>
          <p className="muted selectable-text max-w-prose text-sm leading-6">
            {t("AppInfo.description")}
          </p>
        </div>
      </Panel>
      <Panel className="detail-card">
        <dl className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <dt className="flex items-center gap-3 text-sm font-medium">
            <span className="text-primary flex">
              <Icon name="info" />
            </span>
            {t("AppInfo.version")}
          </dt>
          <dd className="tag selectable-text font-medium">{version}</dd>
        </dl>
      </Panel>
    </div>
  );
}
