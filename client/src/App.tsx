import { useLayoutEffect } from "react";
import { useTranslation } from "react-i18next";
import { BrowserRouter } from "react-router-dom";
import type { M3eThemeElement } from "@m3e/web/theme";
import { TextContextMenu } from "./components/TextContextMenu";
import { densityScale, useTheme } from "./lib/store";
import { AppRoutes } from "./routes";
import "./App.css";

export default function App() {
  useTranslation();
  const scheme = useTheme((state) => state.scheme);
  const textSize = useTheme((state) => state.textSize);
  const density = useTheme((state) => state.density);
  useLayoutEffect(() => {
    const root = document.documentElement;
    const theme = document.querySelector<M3eThemeElement>("m3e-theme")!;
    root.style.colorScheme = scheme === "auto" ? "light dark" : scheme;
    root.dataset.textSize = textSize;
    theme.scheme = scheme;
    theme.density = densityScale[density] ?? 0;
  }, [scheme, textSize, density]);
  return (
    <BrowserRouter>
      <AppRoutes />
      <TextContextMenu />
    </BrowserRouter>
  );
}
