import { t } from "../../../i18n";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import { M3eButton } from "@m3e/react/button";
import { get, useCommand } from "../../../lib/api";
import { type Team } from "../../../lib/types";
import {
  ErrorNotice,
  Field,
  Go,
  Loading,
  PageTitle,
} from "../../../components/ui";

export function TeamApplyPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const team = useQuery({
    queryKey: ["team", id],
    queryFn: () => get<Team>("/teams/" + id),
  });
  const command = useCommand();
  if (team.isPending) return <Loading />;
  if (!team.data) return <ErrorNotice error={team.error} />;
  return (
    <div className="max-w-2xl">
      <PageTitle
        title={t("Teams.applyTitle", { name: team.data.name })}
        description={t("Teams.applyPrivacy")}
      />
      <form
        className="grid gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          command.mutate(
            {
              path: "/applications",
              data: {
                teamId: Number(id),
                intro: form.get("intro"),
                advantage: form.get("advantage") || "",
                contact: form.get("contact"),
              },
            },
            { onSuccess: () => navigate("/account/applications") },
          );
        }}
      >
        <Field
          label={t("Teams.intro")}
          name="intro"
          multiline
          required
          maxLength={10000}
        />
        <Field
          label={t("Teams.advantage")}
          name="advantage"
          multiline
          maxLength={5000}
        />
        <Field
          label={t("Teams.contact")}
          name="contact"
          required
          maxLength={200}
          hint={t("Teams.contactHint")}
        />
        <ErrorNotice error={command.error} />
        <div className="flex flex-wrap gap-3">
          <M3eButton
            variant="filled"
            type="submit"
            disabled={command.isPending}
          >
            {t("Teams.submitApplication")}
          </M3eButton>
          <Go to={"/teams/" + id} variant="text">
            {t("Teams.backTeam")}
          </Go>
        </div>
      </form>
    </div>
  );
}
