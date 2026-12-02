import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import process from "node:process";
const host = process.env.TAURI_DEV_HOST;

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const { DEV_ALLOWED_HOSTS = "" } = loadEnv(mode, process.cwd(), "DEV_");
  const allowedHosts = DEV_ALLOWED_HOSTS.split(",")
    .map((hostname) => hostname.trim())
    .filter(Boolean);

  return {
    plugins: [react(), tailwindcss()],
    cacheDir: mode === "desktop" ? "node_modules/.vite-desktop" : undefined,

    // Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
    //
    // 1. prevent Vite from obscuring rust errors
    clearScreen: false,
    // 2. tauri expects a fixed port, fail if that port is not available
    server: {
      port: 1420,
      strictPort: true,
      allowedHosts,
      proxy: {
        "/api": { target: "http://127.0.0.1:3000", changeOrigin: true },
        "/uploads": { target: "http://127.0.0.1:3000", changeOrigin: true },
      },
      host: host || false,
      hmr: host
        ? {
            protocol: "ws",
            host,
            port: 1421,
          }
        : undefined,
      watch: {
        // 3. tell Vite to ignore watching `src-tauri`
        ignored: ["**/src-tauri/**"],
      },
    },
  };
});
