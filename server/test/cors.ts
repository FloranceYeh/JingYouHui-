import assert from "node:assert/strict";
import { isCorsOriginAllowed, parseCorsOrigins } from "../src/cors";

const defaultRules = parseCorsOrigins();

for (const allowed of [
  "http://localhost:1420",
  "http://127.0.0.1:1420",
  "tauri://localhost",
  "http://tauri.localhost",
  "https://tauri.localhost",
  "https://jingyouhui.pages.dev",
  "https://release-v0-2-0.jingyouhui.pages.dev",
  "https://a1b2c3d4.jingyouhui.pages.dev",
]) {
  assert.equal(
    isCorsOriginAllowed(allowed, defaultRules),
    true,
    `Expected origin to be allowed: ${allowed}`,
  );
}

for (const blocked of [
  "http://jingyouhui.pages.dev",
  "http://preview.jingyouhui.pages.dev",
  "https://a.b.jingyouhui.pages.dev",
  "https://jingyouhui.pages.dev.evil.com",
  "https://evil-jingyouhui.pages.dev",
  "https://example.com",
]) {
  assert.equal(
    isCorsOriginAllowed(blocked, defaultRules),
    false,
    `Expected origin to be blocked: ${blocked}`,
  );
}

const customRules = parseCorsOrigins(
  " https://jingyouhui.pages.dev/ , https://*.jingyouhui.pages.dev , , http://tauri.localhost ",
);
assert.equal(
  isCorsOriginAllowed("https://jingyouhui.pages.dev", customRules),
  true,
);
assert.equal(
  isCorsOriginAllowed("https://pr-14.jingyouhui.pages.dev", customRules),
  true,
);
assert.equal(isCorsOriginAllowed("http://tauri.localhost", customRules), true);
assert.equal(isCorsOriginAllowed("http://localhost:1420", customRules), false);

console.log("CORS origin rules test passed.");
