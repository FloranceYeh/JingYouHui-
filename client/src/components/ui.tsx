import { t } from "../i18n";
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  useLinkClickHandler,
  useLocation,
  useResolvedPath,
} from "react-router-dom";
import { M3eButton } from "@m3e/react/button";
import { M3eCard } from "@m3e/react/card";
import { M3eFormField } from "@m3e/react/form-field";
import { M3eSelect } from "@m3e/react/select";
import { defaultValidationMessages } from "@m3e/web/core";
import type { M3eSelectElement } from "@m3e/web/select";
import { M3eOption } from "@m3e/react/option";
import { M3eIcon } from "@m3e/react/icon";
import { M3eCircularProgressIndicator } from "@m3e/react/progress-indicator";
import { errorMessage } from "../lib/api";
import { isPrimaryRoute } from "../lib/primaryRoutes";
import { statuses } from "../lib/types";

export function Icon({ name, slot }: { name: string; slot?: string }) {
  return <M3eIcon name={name} slot={slot} aria-hidden="true" />;
}
export function Go({
  to,
  children,
  icon,
  variant = "filled",
  "aria-current": current,
}: {
  to: string;
  children: ReactNode;
  icon?: string;
  variant?: "filled" | "tonal" | "outlined" | "text";
  "aria-current"?: "page";
}) {
  // Capture clicks before M3E schedules native link activation.
  const location = useLocation();
  const target = useResolvedPath(to);
  const replace =
    isPrimaryRoute(location.pathname) && isPrimaryRoute(target.pathname);
  const handleClick = useLinkClickHandler<HTMLElement>(to, {
    replace: replace || undefined,
  });
  return (
    <M3eButton
      href={to}
      variant={variant}
      aria-current={current}
      onClickCapture={handleClick}
    >
      {icon && <Icon name={icon} slot="icon" />}
      {children}
    </M3eButton>
  );
}
export function Panel({
  children,
  className = "",
  variant = "outlined",
}: {
  children: ReactNode;
  className?: string;
  variant?: "filled" | "outlined";
}) {
  return (
    <M3eCard variant={variant} className={`min-w-0 ${className}`}>
      <div slot="content" className="min-w-0">
        {children}
      </div>
    </M3eCard>
  );
}
export function Field({
  label,
  multiline,
  hint,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  multiline?: boolean;
  hint?: string;
}) {
  const id = useId();
  const [showError, setShowError] = useState(false);
  return (
    <M3eFormField
      variant="outlined"
      className="w-full min-w-0"
      hideSubscript={hint || showError ? "never" : "always"}
      onInvalidCapture={() => setShowError(true)}
      onInputCapture={(event) => {
        const control = event.target;
        if (
          control instanceof HTMLInputElement ||
          control instanceof HTMLTextAreaElement
        ) {
          if (control.validity.valid) setShowError(false);
        }
      }}
      onBlurCapture={(event) => {
        const control = event.target;
        if (
          control instanceof HTMLInputElement ||
          control instanceof HTMLTextAreaElement
        ) {
          setShowError(!control.validity.valid);
        }
      }}
    >
      <label slot="label" htmlFor={id}>
        {label}
      </label>
      {multiline ? (
        <textarea
          id={id}
          name={props.name}
          defaultValue={props.defaultValue}
          required={props.required}
          maxLength={props.maxLength}
          rows={4}
          disabled={props.disabled}
        />
      ) : (
        <input id={id} {...props} />
      )}
      {hint && <span slot="hint">{hint}</span>}
    </M3eFormField>
  );
}
export function SelectField({
  label,
  name,
  value,
  options,
  onChange,
  requiredMessage,
}: {
  label: string;
  name?: string;
  value?: string;
  options: { value: string; label: string }[];
  onChange?: (value: string) => void;
  requiredMessage?: string;
}) {
  const id = useId();
  const select = useRef<M3eSelectElement>(null);
  const [ready, setReady] = useState(false);
  const [showError, setShowError] = useState(false);
  useLayoutEffect(() => {
    const control = select.current;
    if (control && requiredMessage) {
      control.validationMessages = {
        ...control[defaultValidationMessages],
        valueMissing: requiredMessage,
      };
    }
  }, [requiredMessage]);
  useEffect(() => {
    let active = true;
    // M3E 2.13 attaches a value interceptor before a nested select's first Lit update.
    // Keep it outside the default slot until that update completes.
    void select.current?.updateComplete.then(() => {
      if (active) setReady(true);
    });
    return () => {
      active = false;
    };
  }, []);
  return (
    <M3eFormField
      className="w-full min-w-0"
      variant="outlined"
      hideSubscript={
        showError && requiredMessage && !value ? "never" : "always"
      }
      onInvalidCapture={() => setShowError(select.current?.touched === true)}
    >
      <label slot="label" htmlFor={id}>
        {label}
      </label>
      <M3eSelect
        ref={select}
        slot={ready ? undefined : "initializing"}
        id={id}
        aria-label={label}
        name={name}
        value={value ?? ""}
        required={!!requiredMessage}
        onBlur={() => setShowError(!select.current?.validity.valid)}
        onChange={() => {
          const nextValue = String(select.current?.value ?? "");
          setShowError(!nextValue);
          onChange?.(nextValue);
        }}
      >
        {options.map((option) => (
          <M3eOption key={option.value} value={option.value}>
            {option.label}
          </M3eOption>
        ))}
      </M3eSelect>
    </M3eFormField>
  );
}
export function Status({ value }: { value: string }) {
  return (
    <span
      className={
        "status " +
        (["APPROVED", "ACCEPTED", "OPEN"].includes(value)
          ? "status-good"
          : ["REJECTED", "OFFLINE", "DISSOLVED"].includes(value)
            ? "status-error"
            : "")
      }
    >
      {t(statuses[value] ?? value)}
    </span>
  );
}
export function Tags({ values }: { values: string[] | null }) {
  return (
    <div className="flex flex-wrap gap-2">
      {values?.map((value) => (
        <span key={value} className="tag selectable-text">
          {value}
        </span>
      ))}
    </div>
  );
}
export function Loading() {
  return (
    <div role="status" className="content-loading">
      <M3eCircularProgressIndicator
        indeterminate
        className="loading-indicator"
        aria-label={t("ui.loading")}
      />
      <span className="sr-only">{t("ui.loading")}</span>
    </div>
  );
}
export function ErrorNotice({ error }: { error: unknown }) {
  return error ? (
    <div role="alert" className="error-notice">
      <Icon name="error" />
      <span>{errorMessage(error)}</span>
    </div>
  ) : null;
}
export function Empty({
  title = t("ui.empty"),
  children,
  icon = "inbox",
}: {
  title?: string | null;
  children?: ReactNode;
  icon?: string;
}) {
  return (
    <div className="empty">
      <Icon name={icon} />
      {title && <h3>{title}</h3>}
      {children && <div className="muted">{children}</div>}
    </div>
  );
}
export const PageTitleTarget = createContext<HTMLDivElement | null>(null);

export function PageTitle({
  title,
  selectable = false,
  actions,
}: {
  title: string;
  selectable?: boolean;
  actions?: ReactNode;
}) {
  const target = useContext(PageTitleTarget);
  if (!target) return null;

  return createPortal(
    <div
      data-tauri-drag-region={selectable ? "false" : undefined}
      className={`topbar-heading${selectable ? " selectable-text" : ""}${actions ? " flex items-center justify-between gap-2" : ""}`}
    >
      <h1 className="text-base font-semibold leading-tight sm:text-xl">
        {title}
      </h1>
      {actions && (
        <div data-tauri-drag-region="false" className="shrink-0">
          {actions}
        </div>
      )}
    </div>,
    target,
  );
}
export function Pager({
  page,
  total,
  pageSize,
  setPage,
  disabled = false,
}: {
  page: number;
  total: number;
  pageSize: number;
  setPage: (page: number) => void;
  disabled?: boolean;
}) {
  if (total <= pageSize) return null;
  return (
    <div className="mt-6 flex flex-wrap items-center justify-center gap-2 sm:gap-4">
      <M3eButton
        variant="text"
        disabled={disabled || page === 1}
        onClick={() => setPage(page - 1)}
      >
        {t("ui.previousPage")}
      </M3eButton>
      <span className="muted text-sm">
        {t("ui.pagination", { page, pages: Math.ceil(total / pageSize) })}
      </span>
      <M3eButton
        variant="text"
        disabled={disabled || page * pageSize >= total}
        onClick={() => setPage(page + 1)}
      >
        {t("ui.nextPage")}
      </M3eButton>
    </div>
  );
}
