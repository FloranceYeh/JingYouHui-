import { M3eButton } from "@m3e/react/button";
import { M3eCheckbox } from "@m3e/react/checkbox";
import { ErrorNotice } from "../../../components/ui";
import { t } from "../../../i18n";
import { useCommand } from "../../../lib/api";
import { adminPermissions, type Account } from "../../../lib/types";

export function PermissionForm({
  user,
  onClose,
}: {
  user: Account;
  onClose: () => void;
}) {
  const command = useCommand();
  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        const permissions = new FormData(event.currentTarget).getAll(
          "permissions",
        );
        command.mutate(
          {
            path: "/admin/users/" + user.id + "/permissions",
            method: "PATCH",
            data: { permissions },
          },
          { onSuccess: onClose },
        );
      }}
    >
      <fieldset disabled={command.isPending}>
        <legend className="font-medium">{t("Admin.permissions")}</legend>
        <p className="muted my-2 text-sm">{t("Admin.permissionHint")}</p>
        <div className="grid sm:grid-cols-2">
          {adminPermissions.map((permission) => (
            <label
              key={permission}
              className="flex min-h-12 cursor-pointer items-center gap-3"
            >
              <M3eCheckbox
                name="permissions"
                value={permission}
                checked={user.permissions?.includes(permission) ?? false}
                aria-label={t("Permissions." + permission)}
              />
              <span>{t("Permissions." + permission)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <ErrorNotice error={command.error} />
      <div className="flex gap-2">
        <M3eButton variant="filled" type="submit" disabled={command.isPending}>
          {t("Admin.save")}
        </M3eButton>
        <M3eButton type="button" disabled={command.isPending} onClick={onClose}>
          {t("Teams.cancel")}
        </M3eButton>
      </div>
    </form>
  );
}
