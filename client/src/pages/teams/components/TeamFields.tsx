import { t } from "../../../i18n";
import { splitTags, type Team } from "../../../lib/types";
import { Field } from "../../../components/ui";

export function readTeam(form: FormData) {
  return {
    name: form.get("name"),
    description: form.get("description"),
    maxMember: Number(form.get("maxMember")),
    requireText: form.get("requireText") || "",
    needMajor: splitTags(form.get("needMajor")),
    needSkills: splitTags(form.get("needSkills")),
  };
}

export function TeamFields({ team }: { team?: Team }) {
  return (
    <>
      <Field
        label={t("Teams.name")}
        name="name"
        required
        defaultValue={team?.name}
        maxLength={120}
      />
      <Field
        label={t("Teams.description")}
        name="description"
        required
        multiline
        defaultValue={team?.description}
        maxLength={10000}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label={t("Teams.capacity")}
          name="maxMember"
          type="number"
          min={1}
          max={30}
          required
          defaultValue={team?.maxMember ?? 5}
        />
        <Field
          label={t("Teams.major")}
          name="needMajor"
          defaultValue={team?.needMajor?.join("，")}
          hint={t("Teams.majorHint")}
        />
      </div>
      <Field
        label={t("Teams.skills")}
        name="needSkills"
        defaultValue={team?.needSkills?.join("，")}
        hint={t("Teams.skillsHint")}
      />
      <Field
        label={t("Teams.expectations")}
        name="requireText"
        multiline
        defaultValue={team?.requireText ?? ""}
        maxLength={5000}
      />
    </>
  );
}
