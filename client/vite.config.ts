import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import process from "node:process";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const mobile = mode === "mobile";
  const host = mobile ? process.env.TAURI_DEV_HOST || "127.0.0.1" : undefined;
  const { DEV_ALLOWED_HOSTS = "" } = loadEnv(mode, process.cwd(), "DEV_");
  const allowedHosts = DEV_ALLOWED_HOSTS.split(",")
    .map((hostname) => hostname.trim())
    .filter(Boolean);

  return {
    plugins: [react(), tailwindcss()],
    cacheDir:
      mode === "desktop" || mobile ? `node_modules/.vite-${mode}` : undefined,

    clearScreen: false,
    server: {
      port: mobile ? 1431 : 1420,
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
