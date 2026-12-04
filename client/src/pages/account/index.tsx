import { t } from "../../i18n";
import { useAuth } from "../../lib/store";
import { UserAvatar } from "../../components/UserAvatar";
import { PageTitle } from "../../components/ui";
import { SectionNavigation } from "../../components/SectionNavigation";
import { version } from "../../../package.json";

export function AccountPage() {
  const user = useAuth((state) => state.user)!;
  return (
    <div className="mx-auto grid max-w-2xl gap-(--content-gap)">
      <PageTitle title={t("App.mine")} />
      <div className="flex items-center gap-4 py-2">
        <UserAvatar user={user} size="large" />
        <div className="selectable-text min-w-0">
          <h2 className="text-xl font-semibold">{user.name}</h2>
          <p className="muted mt-1 text-sm">
            {t("Account.studentIdValue", { studentId: user.studentId })}
          </p>
        </div>
      </div>
      <SectionNavigation
        label={t("App.accountNavigation")}
        items={[
          { to: "/account/profile", label: t("App.profile"), icon: "person" },
          { to: "/account/my-teams", label: t("App.myTeams"), icon: "groups" },
          {
            to: "/account/following",
            label: t("Account.following"),
            icon: "favorite",
          },
          {
            to: "/account/applications",
            label: t("App.myApplications"),
            icon: "assignment",
          },
          {
            to: "/account/settings",
            label: t("App.accountSettings"),
            icon: "settings",
          },
          {
            to: "/account/about",
            label: t("AppInfo.title"),
            icon: "info",
            detail: t("AppInfo.versionSummary", { version }),
          },
        ]}
      />
    </div>
  );
}
