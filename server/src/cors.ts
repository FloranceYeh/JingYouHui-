export type CorsOriginRule = string | RegExp;

export const DEFAULT_CORS_ORIGINS = [
  "http://localhost:1420",
  "http://127.0.0.1:1420",
  "tauri://localhost",
  "http://tauri.localhost",
  "https://tauri.localhost",
  "https://jingyouhui.pages.dev",
  "https://*.jingyouhui.pages.dev",
].join(",");

const WILDCARD_SUBDOMAIN = /^(https?):\/\/\*\.([a-z0-9.-]+(?::\d+)?)$/i;

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function parseCorsOrigins(raw?: string): CorsOriginRule[] {
  const input = raw?.trim() ? raw : DEFAULT_CORS_ORIGINS;
  return input
    .split(",")
    .map((entry) => entry.trim().replace(/\/+$/, ""))
    .filter(Boolean)
    .map((entry): CorsOriginRule => {
      const wildcard = WILDCARD_SUBDOMAIN.exec(entry);
      if (!wildcard) return entry;
      const [, protocol, host] = wildcard;
      return new RegExp(
        `^${protocol.toLowerCase()}://[a-z0-9-]+\\.${escapeRegex(host.toLowerCase())}$`,
        "i",
      );
    });
}

export function isCorsOriginAllowed(
  origin: string,
  rules: CorsOriginRule[],
): boolean {
  return rules.some((rule) =>
    typeof rule === "string" ? rule === origin : rule.test(origin),
  );
}
