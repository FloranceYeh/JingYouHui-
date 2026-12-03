import { useState } from "react";
import { M3eButton } from "@m3e/react/button";
import { Directory } from "../components/Directory";
import { ErrorNotice, Panel } from "../../../components/ui";
import { UserAvatar } from "../../../components/UserAvatar";
import { ProfileFields, readProfile } from "../../../components/ProfileFields";
import { useCommand } from "../../../lib/api";
import { useAuth } from "../../../lib/store";
import { PermissionForm } from "./PermissionForm";
import { canManage, type Account } from "../../../lib/types";
import { t } from "../../../i18n";

type ManagedUser = Account & { disabled: boolean };
function UserCard({ user }: { user: ManagedUser }) {
  const actor = useAuth((state) => state.user);
  const isSuper = actor?.role === "SUPER_ADMIN";
  const [assigning, setAssigning] = useState(false);
  const [editing, setEditing] = useState(false);
  const command = useCommand();
  const path = "/admin/users/" + user.id;
  return (
    <Panel>
      <div className="flex items-center gap-3">
        <UserAvatar user={user} />
        <div>
          <h2 className="card-title">{user.name}</h2>
          <p className="muted selectable-text text-sm">
            {t("Account.studentIdValue", { studentId: user.studentId })} ·{" "}
            {user.college}
          </p>
        </div>
      </div>
      <p className="my-3 text-sm">
        {t(
          user.role === "SUPER_ADMIN"
            ? "Admin.superRole"
            : user.role === "ADMIN"
              ? "Admin.adminRole"
              : "Admin.studentRole",
        )}{" "}
        · {t(user.disabled ? "Admin.disabled" : "Admin.active")}
      </p>
      <ErrorNotice error={command.error} />
      {assigning ? (
        <PermissionForm user={user} onClose={() => setAssigning(false)} />
      ) : editing ? (
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            command.mutate(
              {
                path,
                method: "PATCH",
                data: readProfile(new FormData(e.currentTarget)),
              },
              { onSuccess: () => setEditing(false) },
            );
          }}
        >
          <ProfileFields user={user} />
          <div className="flex gap-2">
            <M3eButton
              variant="filled"
              type="submit"
              disabled={command.isPending}
            >
              {t("Admin.save")}
            </M3eButton>
            <M3eButton
              type="button"
              variant="text"
              onClick={() => setEditing(false)}
            >
              {t("Teams.cancel")}
            </M3eButton>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          {canManage(actor, "USER_PROFILE") &&
            (user.role !== "SUPER_ADMIN" || isSuper) && (
              <M3eButton
                variant="tonal"
                disabled={command.isPending}
                onClick={() => setEditing(true)}
              >
                {t("Admin.editProfile")}
              </M3eButton>
            )}
          {isSuper && user.role !== "SUPER_ADMIN" && (
            <M3eButton variant="tonal" onClick={() => setAssigning(true)}>
              {t("Admin.permissions")}
            </M3eButton>
          )}
          {canManage(actor, "USER_ACCESS") &&
            (user.role === "STUDENT" || (isSuper && user.role === "ADMIN")) && (
              <M3eButton
                variant="outlined"
                disabled={command.isPending}
                onClick={() => {
                  command.mutate({
                    path: path + "/access",
                    method: "PATCH",
                    data: { disabled: !user.disabled },
                  });
                }}
              >
                {t(user.disabled ? "Admin.enable" : "Admin.disable")}
              </M3eButton>
            )}
        </div>
      )}
    </Panel>
  );
}
export function AdminUsersPage() {
  return (
    <Directory<ManagedUser>
      path="/admin/users"
      title={t("Admin.users")}
      searchLabel={t("Admin.searchUsers")}
    >
      {(user) => <UserCard key={user.id} user={user} />}
    </Directory>
  );
}
