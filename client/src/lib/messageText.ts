import { t } from "../i18n";
import type { Message } from "./types";

export function messageText(message: Message) {
  const { templateKey, templateParams } = message;
  if (!templateKey) return { title: message.title, body: message.content };

  return {
    title: t(templateKey + ".title"),
    body: t(templateKey + ".content", {
      ...templateParams,
      decision: templateParams?.decisionCode
        ? t("decisions." + templateParams.decisionCode)
        : "",
    }),
  };
}
