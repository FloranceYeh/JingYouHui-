import { useState } from "react";
import { Icon, Panel } from "../../../components/ui";
import { t } from "../../../i18n";
import type { ContactMethod } from "../../../lib/types";

async function copyValue(value: string, element: HTMLElement) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      // Some browsers expose the clipboard API but deny writes.
    }
  }
  const selection = window.getSelection();
  if (!selection) return false;
  const range = document.createRange();
  range.selectNodeContents(element);
  selection.removeAllRanges();
  selection.addRange(range);
  try {
    if (document.execCommand("copy")) {
      selection.removeAllRanges();
      return true;
    }
  } catch {
    // Keep the value selected for manual copying.
  }
  return false;
}

export function ContactList({ contacts }: { contacts: ContactMethod[] }) {
  const [feedback, setFeedback] = useState("");
  return (
    <Panel className="detail-card">
      <section>
        <h2 className="detail-heading mb-3 flex items-center gap-2">
          <span className="text-primary flex">
            <Icon name="contact_page" />
          </span>
          {t("Account.contactTitle")}
        </h2>
        <dl className="grid gap-3">
          {contacts.map((contact, index) => {
            const label =
              contact.label ?? t(`Account.contactTypes.${contact.type}`);
            return (
              <div key={index} className="min-w-0">
                <dt className="muted text-sm [overflow-wrap:anywhere]">
                  {label}
                </dt>
                <dd>
                  <button
                    type="button"
                    className="selectable-text text-primary cursor-pointer py-1 text-left font-medium underline decoration-dotted underline-offset-4 [overflow-wrap:anywhere]"
                    aria-label={t("Account.contactCopy", {
                      label,
                      value: contact.value,
                    })}
                    onClick={async (event) => {
                      const copied = await copyValue(
                        contact.value,
                        event.currentTarget,
                      );
                      setFeedback(
                        copied
                          ? t("Account.contactCopied", { label })
                          : t("Account.contactCopyManual"),
                      );
                    }}
                  >
                    {contact.value}
                  </button>
                </dd>
              </div>
            );
          })}
        </dl>
        <p role="status" className="text-primary text-sm empty:hidden">
          {feedback}
        </p>
      </section>
    </Panel>
  );
}
