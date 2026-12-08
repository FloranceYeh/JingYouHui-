import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Account, School } from "./types";

interface AuthState {
  school: School | null;
  selectSchool: (school: School) => void;
  token: string | null;
  user: Account | null;
  setSession: (token: string, user: Account) => void;
  setUser: (user: Account) => void;
  clear: () => void;
}
export const useAuth = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      school: null,
      selectSchool: (school) => set({ school }),
      setSession: (token, user) => set({ token, user, school: user.school }),
      setUser: (user) =>
        set((state) => ({
          user,
          school:
            user.role === "SUPER_ADMIN"
              ? (state.school ?? user.school)
              : user.school,
        })),
      clear: () => set({ token: null, user: null }),
    }),
    { name: "ccc-demo-session" },
  ),
);

export const densityScale = {
  mostCompact: -3,
  moreCompact: -2,
  compact: -1,
  standard: 0,
  comfortable: 1,
} as const;

export const useClipboardAccess = create<{
  allowed: boolean | null;
  setAllowed: (allowed: boolean) => void;
}>()(
  persist(
    (set) => ({ allowed: false, setAllowed: (allowed) => set({ allowed }) }),
    { name: "ccc-clipboard-access" },
  ),
);

interface UiState {
  scheme: "light" | "dark" | "auto";
  setScheme: (scheme: UiState["scheme"]) => void;
  textSize: "small" | "smaller" | "standard" | "larger" | "large";
  setTextSize: (textSize: UiState["textSize"]) => void;
  density: keyof typeof densityScale;
  setDensity: (density: UiState["density"]) => void;
}
export const useTheme = create<UiState>()(
  persist(
    (set) => ({
      scheme: "auto",
      setScheme: (scheme) => set({ scheme }),
      textSize: "standard",
      setTextSize: (textSize) => set({ textSize }),
      density: "standard",
      setDensity: (density) => set({ density }),
    }),
    { name: "ccc-theme" },
  ),
);
