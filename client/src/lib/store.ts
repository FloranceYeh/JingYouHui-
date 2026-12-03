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

interface UiState {
  scheme: "light" | "dark" | "auto";
  setScheme: (scheme: UiState["scheme"]) => void;
}
export const useTheme = create<UiState>()(
  persist(
    (set) => ({
      scheme: "auto",
      setScheme: (scheme) => set({ scheme }),
    }),
    { name: "ccc-theme" },
  ),
);
