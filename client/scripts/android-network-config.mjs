import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { loadEnv } from "vite";
import nativeApi from "../src/lib/native-api.json" with { type: "json" };

const { VITE_API_URL } = loadEnv("production", process.cwd(), "VITE_");
const origin = new URL(`http://${nativeApi.webviewHost}`);
const api = new URL(VITE_API_URL || nativeApi.defaultUrl, origin);
const hosts = new Set([origin.hostname]);
if (api.protocol === "http:") hosts.add(api.hostname);

const domains = [...hosts].map(
  (host) =>
    `        <domain includeSubdomains="false">${host.replaceAll("&", "&amp;")}</domain>`,
);
const directory = join(process.argv[2], "xml");
await mkdir(directory, { recursive: true });
await writeFile(
  join(directory, "network_security_config.xml"),
  `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
    <base-config cleartextTrafficPermitted="false" />
    <domain-config cleartextTrafficPermitted="true">
${domains.join("\n")}
    </domain-config>
</network-security-config>
`,
);
