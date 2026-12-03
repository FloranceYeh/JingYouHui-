import { Navigate } from "react-router-dom";
import { useState } from "react";
import { SchoolField } from "../../../components/SchoolField";
import { M3eButton } from "@m3e/react/button";
import { M3eCheckbox } from "@m3e/react/checkbox";
import { t } from "../../../i18n";
import { queryClient, useCommand } from "../../../lib/api";
import { useAuth } from "../../../lib/store";
import { splitTags } from "../../../lib/types";
import {
  ErrorNotice,
  Field,
  Go,
  PageTitle,
  Panel,
} from "../../../components/ui";

export function AdmissionPage() {
  const token = useAuth((state) => state.token);
  const [school, setSchool] = useState(useAuth.getState().school);
  const command = useCommand<{ id: number; status: "PENDING" }>();
  if (token) return <Navigate to="/account/profile" replace />;
  return (
    <div className="mx-auto max-w-2xl py-6">
      <PageTitle title={t("Admission.title")} />
      {command.isSuccess ? (
        <Panel>
          <div role="status">
            <h2 className="text-xl font-semibold">
              {t("Admission.submitted")}
            </h2>
            <p className="muted my-4 leading-7">
              {t("Admission.submittedHint")}
            </p>
          </div>
          <Go to="/account/login">{t("Account.goLogin")}</Go>
        </Panel>
      ) : (
        <Panel>
          <form
            className="grid gap-6"
            onSubmit={(event) => {
              event.preventDefault();
              if (!school) return;
              const form = new FormData(event.currentTarget);
              command.mutate(
                {
                  path: "/auth/register",
                  data: {
                    schoolId: school.id,
                    studentId: form.get("studentId"),
                    password: form.get("password"),
                    name: form.get("name"),
                    college: form.get("college"),
                    grade: form.get("grade"),
                    major: form.get("major"),
                    skillTags: [
                      ...new Set([
                        ...form.getAll("skills").map(String),
                        ...splitTags(form.get("otherSkills")),
                      ]),
                    ],
                    competitionExperience: form.get("competitionExperience"),
                    teamworkAnswer: form.get("teamworkAnswer"),
                  },
                },
                {
                  onSuccess: () => {
                    queryClient.clear();
                    useAuth.getState().selectSchool(school);
                  },
                },
              );
            }}
          >
            <SchoolField value={school} onChange={setSchool} />
            <Field
              label={t("Account.studentId")}
              name="studentId"
              autoComplete="username"
              inputMode="numeric"
              pattern="[0-9]{6,20}"
              required
              maxLength={20}
            />
            <Field
              label={t("Account.name")}
              name="name"
              autoComplete="name"
              required
              maxLength={120}
            />
            <Field
              label={t("Account.college")}
              name="college"
              required
              maxLength={120}
            />
            <div className="grid gap-6 sm:grid-cols-2">
              <Field
                label={t("Admission.grade")}
                name="grade"
                inputMode="numeric"
                pattern="20[0-9]{2}"
                maxLength={4}
                required
              />
              <Field
                label={t("Account.major")}
                name="major"
                required
                maxLength={120}
              />
            </div>
            <fieldset>
              <legend className="mb-3 font-medium">
                {t("Admission.skills")}
              </legend>
              <p className="muted mb-3 text-sm">{t("Admission.skillsHint")}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {[
                  "Admission.skillOptions.programming",
                  "Admission.skillOptions.modeling",
                  "Admission.skillOptions.presentation",
                  "Admission.skillOptions.research",
                  "Admission.skillOptions.video",
                ].map((skill) => (
                  <label
                    key={skill}
                    className="flex min-h-12 cursor-pointer items-center gap-3"
                  >
                    <M3eCheckbox
                      name="skills"
                      value={t(skill)}
                      aria-label={t(skill)}
                    />
                    <span>{t(skill)}</span>
                  </label>
                ))}
              </div>
              <div className="mt-4">
                <Field
                  label={t("Admission.otherSkills")}
                  name="otherSkills"
                  maxLength={800}
                  hint={t("Admission.otherSkillsHint")}
                />
              </div>
            </fieldset>
            <Field
              label={t("Admission.experience")}
              name="competitionExperience"
              multiline
              required
              maxLength={5000}
              hint={t("Admission.experienceHint")}
            />
            <fieldset className="min-w-0">
              <legend className="mb-4 font-medium leading-7">
                {t("Admission.question")}
              </legend>
              <Field
                label={t("Admission.answer")}
                name="teamworkAnswer"
                multiline
                required
                maxLength={5000}
              />
            </fieldset>
            <Field
              label={t("Account.password")}
              name="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={128}
              hint={t("Admission.passwordHint")}
            />
            <ErrorNotice error={command.error} />
            <M3eButton
              variant="filled"
              type="submit"
              disabled={command.isPending || !school}
            >
              {command.isPending
                ? t("Account.submitting")
                : t("Admission.submit")}
            </M3eButton>
            <p className="muted text-sm leading-6">
              {t("Admission.resubmitHint")}
            </p>
          </form>
        </Panel>
      )}
      {!command.isSuccess && (
        <div className="mt-5 flex justify-center">
          <Go to="/account/login" variant="text">
            {t("Account.goLogin")}
          </Go>
        </div>
      )}
    </div>
  );
}
