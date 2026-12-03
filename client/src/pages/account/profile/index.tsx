import { t } from "../../../i18n";
import { useState } from "react";
import { useLinkClickHandler } from "react-router-dom";
import { M3eButton } from "@m3e/react/button";
import { M3eActionList, M3eListAction } from "@m3e/react/list";
import { version } from "../../../../package.json";
import { useCommand } from "../../../lib/api";
import { UserAvatar } from "../../../components/UserAvatar";
import { useAuth } from "../../../lib/store";
import { splitTags, type Account } from "../../../lib/types";
import {
  ErrorNotice,
  Field,
  Go,
  Icon,
  PageTitle,
} from "../../../components/ui";

export function ProfilePage() {
  const user = useAuth((state) => state.user)!;
  const setUser = useAuth((state) => state.setUser);
  const command = useCommand<Account>();
  const upload = useCommand<{ avatar: string }>();
  const [saved, setSaved] = useState(false);
  const openAppInfo = useLinkClickHandler<HTMLElement>("/account/about");
  return (
    <div className="max-w-2xl">
      <PageTitle title={t("Account.profileTitle")} />
      <div className="mb-7 flex items-center gap-5">
        <UserAvatar user={user} size="large" />
        <div>
          <p className="selectable-text font-semibold">{user.name}</p>
          <p className="muted text-sm">{user.school?.name}</p>
          <p className="muted selectable-text mb-2 mt-1 text-sm">
            {t("Account.studentIdValue", { studentId: user.studentId })}
          </p>
          <label className="text-primary cursor-pointer text-sm">
            {upload.isPending
              ? t("Account.uploading")
              : t("Account.changeAvatar")}
            <input
              className="sr-only"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={upload.isPending}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                const data = new FormData();
                data.append("file", file);
                upload.mutate(
                  { path: "/uploads/avatar", data },
                  {
                    onSuccess: ({ avatar }) =>
                      setUser({ ...useAuth.getState().user!, avatar }),
                  },
                );
                event.target.value = "";
              }}
            />
          </label>
          <p className="muted mt-1 text-xs">{t("Account.avatarHint")}</p>
        </div>
      </div>
      <ErrorNotice error={upload.error} />
      <form
        className="grid gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          setSaved(false);
          const form = new FormData(event.currentTarget);
          command.mutate(
            {
              path: "/users/profile",
              method: "PATCH",
              data: {
                name: form.get("name"),
                college: form.get("college"),
                major: form.get("major"),
                grade: form.get("grade"),
                skillTags: splitTags(form.get("skillTags")),
              },
            },
            {
              onSuccess: (account) => {
                setUser(account);
                setSaved(true);
              },
            },
          );
        }}
      >
        <Field
          label={t("Account.name")}
          name="name"
          defaultValue={user.name}
          required
          maxLength={120}
        />
        <Field
          label={t("Account.college")}
          name="college"
          defaultValue={user.college}
          required
          maxLength={120}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label={t("Account.major")}
            name="major"
            defaultValue={user.major}
            required
            maxLength={120}
          />
          <Field
            label={t("Account.grade")}
            name="grade"
            defaultValue={user.grade}
            required
            pattern="20[0-9]{2}"
          />
        </div>
        <Field
          label={t("Account.skillTags")}
          name="skillTags"
          defaultValue={user.skillTags?.join("，")}
          hint={t("Account.skillTagsHint")}
        />
        <ErrorNotice error={command.error} />
        {saved && (
          <p role="status" className="text-primary">
            {t("Account.profileSaved")}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <M3eButton
            variant="filled"
            type="submit"
            disabled={command.isPending}
          >
            {t("Account.saveProfile")}
          </M3eButton>
          <Go to={"/users/" + user.id} variant="text">
            {t("Account.viewPublicProfile")}
          </Go>
        </div>
      </form>
      <M3eActionList className="mt-8" variant="segmented">
        <M3eListAction href="/account/about" onClickCapture={openAppInfo}>
          <Icon name="info" slot="leading" />
          {t("AppInfo.title")}
          <span slot="supporting-text">
            {t("AppInfo.versionSummary", { version })}
          </span>
          <Icon name="chevron_right" slot="trailing" />
        </M3eListAction>
      </M3eActionList>
    </div>
  );
}
