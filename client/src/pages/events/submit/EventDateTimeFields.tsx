import { useEffect, useId, useRef, useState } from "react";
import { M3eDateInput, type M3eDateInputElement } from "@m3e/react/date-input";
import { M3eDatepicker, M3eDatepickerToggle } from "@m3e/react/datepicker";
import { M3eFormField } from "@m3e/react/form-field";
import { M3eIconButton } from "@m3e/react/icon-button";
import { M3eTimepicker, M3eTimepickerToggle } from "@m3e/react/timepicker";
import { Icon } from "../../../components/ui";
import { t } from "../../../i18n";

export function EventDateTimeFields({
  name,
  defaultValue,
}: {
  name: "signEnd" | "contestStart";
  defaultValue?: string;
}) {
  const id = useId();
  const dateInput = useRef<M3eDateInputElement>(null);
  const timeInput = useRef<M3eDateInputElement>(null);
  const [ready, setReady] = useState(false);
  const [initialDate] = useState(() =>
    defaultValue ? new Date(defaultValue) : null,
  );
  useEffect(() => {
    let active = true;
    // The React wrapper reapplies value on every render. Seed these editable inputs once.
    for (const input of [dateInput.current!, timeInput.current!]) {
      input.value = initialDate;
      input.validationMessages = {
        ...input.validationMessages,
        valueMissing: t("Teams.requiredDateTime"),
        typeMismatch: t("Teams.incompleteDateTime"),
      };
    }
    // M3E 2.13 form fields intercept value. Let Lit initialize both inputs first.
    void Promise.all([
      dateInput.current!.updateComplete,
      timeInput.current!.updateComplete,
    ]).then(() => {
      if (active) setReady(true);
    });
    return () => {
      active = false;
    };
  }, [initialDate]);
  function fillMidnight(event: Event) {
    const date = (event.currentTarget as M3eDateInputElement).value;
    const time = timeInput.current;
    if (date && time && !time.value) {
      const midnight = new Date(date);
      midnight.setHours(0, 0, 0, 0);
      time.value = midnight;
    }
  }
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-medium">
        {t(`Discover.${name}`)}
      </legend>
      <div className="grid grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] gap-2 sm:grid-cols-2 sm:gap-4">
        {(["date", "time"] as const).map((type) => {
          const isDate = type === "date";
          const inputRef = isDate ? dateInput : timeInput;
          const fieldId = `${id}-${type}`;
          const pickerId = `${fieldId}-picker`;
          const label = t(`Teams.${name}${isDate ? "Date" : ""}`);
          const pickerLabel = t("Teams.chooseDateTime", { field: label });
          const pickerProps = {
            id: pickerId,
            htmlFor: fieldId,
            confirmLabel: t("Teams.confirm"),
            dismissLabel: t("Teams.cancel"),
          };
          return (
            <div key={type} className="min-w-0">
              <M3eFormField
                variant="outlined"
                hideSubscript="always"
                className="w-full min-w-0"
              >
                <label
                  slot="label"
                  htmlFor={fieldId}
                  className="pointer-events-auto"
                  onClick={(event) => {
                    event.preventDefault();
                    inputRef.current?.focus();
                  }}
                >
                  {t(isDate ? "Teams.dateLabel" : "Teams.timeLabel")}
                </label>
                <M3eDateInput
                  id={fieldId}
                  aria-label={label}
                  name={isDate ? name : `${name}Time`}
                  ref={inputRef}
                  slot={ready ? undefined : "initializing"}
                  type={type}
                  timeFormat="24"
                  onInput={isDate ? fillMidnight : undefined}
                  onChange={isDate ? fillMidnight : undefined}
                  required
                />
                <M3eIconButton
                  slot="suffix"
                  type="button"
                  aria-label={pickerLabel}
                >
                  <Icon name={isDate ? "calendar_today" : "schedule"} />
                  {isDate ? (
                    <M3eDatepickerToggle htmlFor={pickerId} />
                  ) : (
                    <M3eTimepickerToggle htmlFor={pickerId} />
                  )}
                </M3eIconButton>
              </M3eFormField>
              {isDate ? (
                <M3eDatepicker
                  {...pickerProps}
                  variant="auto"
                  label={pickerLabel}
                />
              ) : (
                <M3eTimepicker
                  {...pickerProps}
                  variant="auto"
                  format="24"
                  dialLabel={pickerLabel}
                  inputLabel={label}
                  modeToggleLabel={t("Teams.switchTimeMode")}
                  hourLabel={t("Teams.hour")}
                  minuteLabel={t("Teams.minute")}
                />
              )}
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
