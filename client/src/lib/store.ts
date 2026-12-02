import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Account } from "./types";

interface AuthState {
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
      setSession: (token, user) => set({ token, user }),
      setUser: (user) => set({ user }),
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
