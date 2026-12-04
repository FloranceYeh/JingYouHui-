import { t } from "../../../i18n";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { M3eButton } from "@m3e/react/button";
import type { M3eDateInputElement } from "@m3e/react/date-input";
import { assetUrl, useCommand } from "../../../lib/api";
import { eventTypes, levels, type Competition } from "../../../lib/types";
import { EventDateTimeFields } from "./EventDateTimeFields";
import {
  ErrorNotice,
  Field,
  Go,
  PageTitle,
  Panel,
  SelectField,
} from "../../../components/ui";

export function EventSubmitPage({
  competition,
}: {
  competition?: Competition;
}) {
  const command = useCommand<Competition>();
  const navigate = useNavigate();
  const [level, setLevel] = useState<string>(competition?.level ?? "SCHOOL");
  const [type, setType] = useState(competition?.type ?? "PROGRAMMING");
  const posterInput = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState("");
  const [posterError, setPosterError] = useState("");
  const [removePoster, setRemovePoster] = useState(false);
  const posterSrc =
    preview ||
    (!removePoster && assetUrl(competition?.poster ?? null)) ||
    undefined;
  function resetSelection() {
    const input = posterInput.current!;
    input.value = "";
    input.setCustomValidity("");
    setPosterError("");
    setPreview("");
  }
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    for (const field of event.currentTarget.querySelectorAll<M3eDateInputElement>(
      "m3e-date-input",
    )) {
      if (!field.reportValidity()) {
        field.focus();
        return;
      }
    }
    const form = new FormData(event.currentTarget);
    form.set("level", level);
    form.set("type", type);
    for (const key of ["signEnd", "contestStart"]) {
      const date = new Date(String(form.get(key)));
      const time = new Date(String(form.get(key + "Time")));
      if (date.getTime() !== time.getTime()) {
        date.setHours(
          time.getHours(),
          time.getMinutes(),
          time.getSeconds(),
          time.getMilliseconds(),
        );
      }
      form.set(key, date.toISOString());
      form.delete(key + "Time");
    }
    if (!posterInput.current?.files?.length) form.delete("poster");
    if (removePoster) form.set("removePoster", "true");
    command.mutate(
      {
        path: competition
          ? "/admin/competitions/" + competition.id
          : "/competitions",
        method: competition ? "PATCH" : "POST",
        data: form,
      },
      { onSuccess: (competition) => navigate("/events/" + competition.id) },
    );
  }
  return (
    <div className="max-w-2xl">
      <PageTitle
        title={competition ? t("Admin.editEvent") : t("Teams.eventSubmitTitle")}
      />
      <form onSubmit={submit} className="grid gap-5">
        <Field
          label={t("Teams.eventName")}
          name="name"
          defaultValue={competition?.name}
          required
          maxLength={120}
        />
        <Field
          label={t("Teams.organizer")}
          name="organizer"
          defaultValue={competition?.organizer}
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
        </div>
        <EventDateTimeFields
          name="signEnd"
          defaultValue={competition?.signEnd}
        />
        <EventDateTimeFields
          name="contestStart"
          defaultValue={competition?.contestStart}
        />
        <Field
          label={t("Teams.eventDescription")}
          name="description"
          defaultValue={competition?.description}
          multiline
          required
          maxLength={10000}
        />
        <Panel>
          <div className="grid min-w-0 gap-3">
            <label htmlFor="event-poster" className="font-medium">
              {t("Teams.poster")}
            </label>
            <input
              ref={posterInput}
              id="event-poster"
              className="w-full cursor-pointer text-sm file:me-3 file:cursor-pointer file:rounded-full file:bg-primary-container file:px-4 file:py-2 file:text-on-primary-container"
              type="file"
              name="poster"
              accept="image/png,image/jpeg,image/webp"
              aria-describedby="poster-hint"
              onChange={({ currentTarget }) => {
                const file = currentTarget.files?.[0];
                if (file) setRemovePoster(false);
                const error =
                  file && file.size > 5 * 1024 * 1024
                    ? t("errors.posterTooLarge")
                    : "";
                setPosterError(error);
                currentTarget.setCustomValidity(error);
                if (error) currentTarget.reportValidity();
                setPreview(file && !error ? URL.createObjectURL(file) : "");
              }}
            />
            <p id="poster-hint" className="muted text-sm">
              {t("Teams.posterHint")}
            </p>
            {posterError && (
              <p
                className="text-sm text-[var(--md-sys-color-error)]"
                role="alert"
              >
                {posterError}
              </p>
            )}
            {posterSrc && (
              <img
                className="max-h-64 w-full rounded-xl bg-surface-container-low object-contain"
                src={posterSrc}
                alt={t("Teams.posterPreview")}
              />
            )}
            {(posterSrc || posterError || removePoster) && (
              <div className="flex flex-wrap gap-2">
                {(posterSrc || posterError) && (
                  <M3eButton
                    type="button"
                    variant="text"
                    onClick={() => {
                      resetSelection();
                      setRemovePoster(!!competition?.poster);
                    }}
                  >
                    {t("Teams.removePoster")}
                  </M3eButton>
                )}
                {competition?.poster &&
                  (removePoster || preview || posterError) && (
                    <M3eButton
                      type="button"
                      variant="text"
                      onClick={() => {
                        resetSelection();
                        setRemovePoster(false);
                      }}
                    >
                      {t("Teams.restorePoster")}
                    </M3eButton>
                  )}
              </div>
            )}
          </div>
        </Panel>
        <ErrorNotice error={command.error} />
        <div className="flex flex-wrap gap-3">
          <M3eButton
            type="submit"
            variant="filled"
            disabled={command.isPending}
          >
            {competition ? t("Admin.save") : t("Teams.submitReview")}
          </M3eButton>
          <Go
            to={competition ? "/admin/competitions" : "/events"}
            variant="text"
          >
            {t("Teams.cancel")}
          </Go>
        </div>
      </form>
    </div>
  );
}
