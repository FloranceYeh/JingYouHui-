import { t } from "../../../i18n";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { get } from "../../../lib/api";
import { UserAvatar } from "../../../components/UserAvatar";
import { type PublicUser } from "../../../lib/types";
import { ErrorNotice, Loading, Panel, Tags } from "../../../components/ui";

export function PublicUserPage() {
  const { userId } = useParams();
  const result = useQuery({
    queryKey: ["user", userId],
    queryFn: () => get<PublicUser>("/users/" + userId),
  });
  if (result.isPending) return <Loading />;
  if (!result.data) return <ErrorNotice error={result.error} />;
  const user = result.data;
  return (
    <div className="max-w-2xl">
      <Panel>
        <div className="flex items-center gap-5">
          <UserAvatar user={user} size="large" />
          <div className="selectable-text">
            <h1 className="text-3xl font-semibold">{user.name}</h1>
            <p className="muted mt-3">{user.college}</p>
          </div>
        </div>
        <p className="selectable-text my-6">
          {t("Account.memberProfile", { major: user.major, grade: user.grade })}
        </p>
        <h2 className="mb-4 text-lg font-medium">{t("Account.skillsTitle")}</h2>
        {user.skillTags?.length ? (
          <Tags values={user.skillTags} />
        ) : (
          <p className="muted">{t("Account.noSkills")}</p>
        )}
      </Panel>
    </div>
  );
}
