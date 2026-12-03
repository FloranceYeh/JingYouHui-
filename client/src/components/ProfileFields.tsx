import { t } from "../i18n";
import { Field } from "./ui";
import { splitTags, type Account } from "../lib/types";
export function readProfile(form: FormData) {
  return {
    name: form.get("name"),
    college: form.get("college"),
    major: form.get("major"),
    grade: form.get("grade"),
    skillTags: splitTags(form.get("skillTags")),
  };
}
export function ProfileFields({ user }: { user: Account }) {
  return (
    <>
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
    </>
  );
}
