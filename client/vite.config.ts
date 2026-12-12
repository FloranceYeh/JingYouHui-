import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import process from "node:process";

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  const mobile = mode === "mobile";
  const host = mobile ? process.env.TAURI_DEV_HOST || "127.0.0.1" : undefined;
  const mobilePort = 1431;
  const { DEV_ALLOWED_HOSTS = "", VITE_API_URL } = loadEnv(
    mode,
    process.cwd(),
    ["DEV_", "VITE_"],
  );
  const allowedHosts = DEV_ALLOWED_HOSTS.split(",")
    .map((hostname) => hostname.trim())
    .filter(Boolean);

  return {
    envPrefix: ["VITE_", "TAURI_ENV_PLATFORM"],
    plugins: [react(), tailwindcss()],
    // The fallback encoder resolves its WASM files relative to its module URL.
    optimizeDeps: { exclude: ["@jsquash/webp"] },
    // Android's WebView origin is tauri.localhost even when Vite serves the app.
    define:
      command === "serve" && mobile && !VITE_API_URL
        ? {
            "import.meta.env.VITE_API_URL": JSON.stringify(
              `http://${host}:${mobilePort}/api`,
            ),
          }
        : undefined,
    cacheDir:
      mode === "desktop" || mobile ? `node_modules/.vite-${mode}` : undefined,

    clearScreen: false,
    server: {
      port: mobile ? mobilePort : 1420,
      strictPort: true,
      allowedHosts,
      proxy: {
        "/api": { target: "http://127.0.0.1:3000", changeOrigin: true },
        "/uploads": { target: "http://127.0.0.1:3000", changeOrigin: true },
      },
      host: host || false,
      watch: {
        ignored: ["**/src-tauri/**"],
      },
    },
  };
});
