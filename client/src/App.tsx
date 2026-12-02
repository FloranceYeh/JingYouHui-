import { useLayoutEffect } from "react";
import { useTranslation } from "react-i18next";
import { BrowserRouter } from "react-router-dom";
import type { M3eThemeElement } from "@m3e/web/theme";
import { useTheme } from "./lib/store";
import { AppRoutes } from "./routes";
import "./App.css";

export default function App() {
  useTranslation();
  const scheme = useTheme((state) => state.scheme);
  useLayoutEffect(() => {
    document.documentElement.style.colorScheme =
      scheme === "auto" ? "light dark" : scheme;
    document.querySelector<M3eThemeElement>("m3e-theme")!.scheme = scheme;
  }, [scheme]);
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
