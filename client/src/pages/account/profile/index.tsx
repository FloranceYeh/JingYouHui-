import { t } from "../../../i18n";
import { useState } from "react";
import { M3eButton } from "@m3e/react/button";
import { useCommand } from "../../../lib/api";
import { PortfolioGallery } from "../../../components/PortfolioGallery";
import { UserAvatar } from "../../../components/UserAvatar";
import { ImageCropInput } from "../../../components/ImageCropInput";
import { useAuth } from "../../../lib/store";
import { ProfileFields, readProfile } from "../../../components/ProfileFields";
import { ContactFields, readContacts } from "./ContactFields";
import type { Account } from "../../../lib/types";
import { ErrorNotice, Field, Go, PageTitle } from "../../../components/ui";

export function ProfilePage() {
  const user = useAuth((state) => state.user)!;
  const setUser = useAuth((state) => state.setUser);
  const command = useCommand<Account>();
  const upload = useCommand<{ avatar: string }>();
  const [saved, setSaved] = useState(false);
  const portfolioLoaded =
    user.achievements !== undefined && user.experience !== undefined;
  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle title={t("Account.profileTitle")} />
      <div className="mb-7 flex items-center gap-5">
        <UserAvatar user={user} size="large" />
        <div>
          <p className="selectable-text font-semibold">{user.name}</p>
          <p className="muted selectable-text mb-2 mt-1 text-sm">
            {t("Account.studentIdValue", { studentId: user.studentId })}
          </p>
          <ImageCropInput
            purpose="avatar"
            label={t(
              upload.isPending ? "Account.uploading" : "Account.changeAvatar",
            )}
            disabled={upload.isPending}
            onConfirm={(file) => {
              const data = new FormData();
              data.append("file", file);
              upload.mutate(
                { path: "/uploads/avatar", data },
                {
                  onSuccess: ({ avatar }) =>
                    setUser({ ...useAuth.getState().user!, avatar }),
                },
              );
            }}
          />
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
                ...readProfile(form),
                ...(user.contactMethods !== undefined && {
                  contactMethods: readContacts(form),
                }),
                ...(portfolioLoaded && {
                  achievements: form.get("achievements"),
                  experience: form.get("experience"),
                }),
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
        <ProfileFields user={user} showSchool />
        {user.contactMethods !== undefined && (
          <ContactFields key={user.id} contacts={user.contactMethods ?? []} />
        )}
        {portfolioLoaded && (
          <fieldset className="min-w-0 border-outline-variant border-t pt-4">
            <legend className="pr-3 font-semibold">
              {t("Account.portfolioTitle")}
            </legend>
            <p className="muted mb-4 text-sm">
              {t("Account.portfolioVisibility")}
            </p>
            <div className="grid gap-5">
              {(["achievements", "experience"] as const).map((section) => (
                <div key={section} className="grid gap-3">
                  <Field
                    multiline
                    name={section}
                    label={t(`Account.${section}`)}
                    hint={t(`Account.${section}Hint`)}
                    defaultValue={user[section] ?? ""}
                    maxLength={5000}
                  />
                  {user.portfolioImages && (
                    <PortfolioGallery
                      owner={user}
                      section={section}
                      images={user.portfolioImages.filter(
                        (image) => image.section === section,
                      )}
                      editable
                    />
                  )}
                </div>
              ))}
            </div>
          </fieldset>
        )}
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
    </div>
  );
}
