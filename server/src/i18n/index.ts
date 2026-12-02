import i18n from "i18next";
import zhCN from "./zh-CN.json";

void i18n.init({
  resources: { "zh-CN": { translation: zhCN } },
  lng: "zh-CN",
  fallbackLng: "zh-CN",
  interpolation: { escapeValue: false },
  initAsync: false,
});

export function t(key: string, values: Record<string, string | number> = {}) {
  return String(i18n.t(key, values));
}
