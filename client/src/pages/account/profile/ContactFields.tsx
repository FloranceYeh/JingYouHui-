import { useRef, useState } from "react";
import { M3eButton } from "@m3e/react/button";
import { Field, Icon, SelectField } from "../../../components/ui";
import { t } from "../../../i18n";
import {
  contactTypes,
  type ContactMethod,
  type ContactType,
} from "../../../lib/types";

export function readContacts(form: FormData) {
  return form.getAll("contactKey").map((key) => {
    const type = form.get(`contactType-${key}`);
    return {
      type,
      value: form.get(`contactValue-${key}`),
      ...(type === "custom" && { label: form.get(`contactLabel-${key}`) }),
    };
  });
}

export function ContactFields({ contacts }: { contacts: ContactMethod[] }) {
  const [rows, setRows] = useState(() =>
    contacts.map((item, key) => ({ ...item, key })),
  );
  const nextKey = useRef(contacts.length);
  return (
    <fieldset className="min-w-0 border-outline-variant border-t pt-4">
      <legend className="pr-3 font-semibold">
        {t("Account.contactTitle")}
      </legend>
      <p className="muted mb-4 text-sm">{t("Account.contactVisibility")}</p>
      <div className="grid gap-4">
        {rows.map((row) => (
          <div
            key={row.key}
            className="grid min-w-0 gap-3 rounded-xl border border-outline-variant p-3 sm:grid-cols-2"
          >
            <input type="hidden" name="contactKey" value={row.key} />
            <input
              type="hidden"
              name={`contactType-${row.key}`}
              value={row.type}
            />
            <SelectField
              label={t("Account.contactType")}
              value={row.type}
              options={contactTypes.map((value) => ({
                value,
                label: t(`Account.contactTypes.${value}`),
              }))}
              onChange={(value) =>
                setRows((current) =>
                  current.map((item) =>
                    item.key === row.key
                      ? { ...item, type: value as ContactType }
                      : item,
                  ),
                )
              }
            />
            <Field
              name={`contactValue-${row.key}`}
              label={t("Account.contactValue")}
              defaultValue={row.value}
              maxLength={160}
              required
            />
            {row.type === "custom" && (
              <Field
                name={`contactLabel-${row.key}`}
                label={t("Account.contactLabel")}
                defaultValue={row.label ?? ""}
                maxLength={30}
                required
              />
            )}
            <div className="sm:col-span-2">
              <M3eButton
                variant="text"
                type="button"
                onClick={() =>
                  setRows((current) =>
                    current.filter((item) => item.key !== row.key),
                  )
                }
              >
                {t("Account.contactRemove")}
              </M3eButton>
            </div>
          </div>
        ))}
        <div>
          <M3eButton
            variant="outlined"
            type="button"
            disabled={rows.length >= 12}
            onClick={() => {
              const row = {
                key: nextKey.current++,
                type: "phone" as const,
                value: "",
              };
              setRows((current) => [...current, row]);
            }}
          >
            <Icon name="add" slot="icon" />
            <span>{t("Account.contactAdd")}</span>
          </M3eButton>
        </div>
      </div>
    </fieldset>
  );
}
