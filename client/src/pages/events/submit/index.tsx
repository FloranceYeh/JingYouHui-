import { t } from "../../../i18n";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { M3eButton } from "@m3e/react/button";
import { useCommand } from "../../../lib/api";
import { eventTypes, levels, type Competition } from "../../../lib/types";
import {
  ErrorNotice,
  Field,
  Go,
  PageTitle,
  SelectField,
} from "../../../components/ui";

export function EventSubmitPage() {
  const command = useCommand<Competition>();
  const navigate = useNavigate();
  const [level, setLevel] = useState("SCHOOL");
  const [type, setType] = useState("PROGRAMMING");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    command.mutate(
      {
        path: "/competitions",
        data: {
          name: form.get("name"),
          organizer: form.get("organizer"),
          level,
          type,
          signEnd: new Date(String(form.get("signEnd"))).toISOString(),
          contestStart: new Date(
            String(form.get("contestStart")),
          ).toISOString(),
          description: form.get("description"),
        },
      },
      { onSuccess: (competition) => navigate("/events/" + competition.id) },
    );
  }
  return (
    <div className="max-w-2xl">
      <PageTitle
        title={t("Teams.eventSubmitTitle")}
        description={t("Teams.eventSubmitDescription")}
      />
      <form onSubmit={submit} className="grid gap-5">
        <Field
          label={t("Teams.eventName")}
          name="name"
          required
          maxLength={120}
        />
        <Field
          label={t("Teams.organizer")}
          name="organizer"
          required
          maxLength={120}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            label={t("Teams.level")}
            value={level}
            onChange={setLevel}
            options={Object.entries(levels).map(([value, label]) => ({
              value,
              label: t(label),
            }))}
          />
          <SelectField
            label={t("Teams.type")}
            value={type}
            onChange={setType}
            options={Object.entries(eventTypes).map(([value, label]) => ({
              value,
              label: t(label),
            }))}
          />
          <Field
            label={t("Teams.signEnd")}
            name="signEnd"
            type="datetime-local"
            required
          />
          <Field
            label={t("Teams.contestStart")}
            name="contestStart"
            type="datetime-local"
            required
          />
        </div>
        <Field
          label={t("Teams.eventDescription")}
          name="description"
          multiline
          required
          maxLength={10000}
        />
        <ErrorNotice error={command.error} />
        <div className="flex flex-wrap gap-3">
          <M3eButton
            type="submit"
            variant="filled"
            disabled={command.isPending}
          >
            {t("Teams.submitReview")}
          </M3eButton>
          <Go to="/events" variant="text">
            {t("Teams.cancel")}
          </Go>
        </div>
      </form>
    </div>
  );
}
