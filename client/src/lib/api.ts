import { t } from "../i18n";
import axios, { type Method } from "axios";
import {
  QueryClient,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { useAuth } from "./store";
import nativeApi from "./native-api.json";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 15000, refetchOnWindowFocus: true },
  },
});
export const api = axios.create({
  baseURL:
    import.meta.env.VITE_API_URL ||
    (location.protocol === "tauri:" ||
    location.hostname === nativeApi.webviewHost
      ? nativeApi.defaultUrl
      : "/api"),
  timeout: 15000,
});
api.interceptors.request.use((config) => {
  const { token, school, user } = useAuth.getState();
  if (token) config.headers.Authorization = "Bearer " + token;
  if (school && (!token || user?.role === "SUPER_ADMIN"))
    config.headers["X-School-Id"] ??= String(school.id);
  return config;
});
api.interceptors.response.use(
  (response) => {
    const contentType = String(response.headers?.["content-type"] ?? "");
    if (contentType.toLowerCase().includes("text/html")) {
      return Promise.reject(
        new axios.AxiosError(
          t("api.unreachable"),
          "ERR_BAD_RESPONSE",
          response.config,
          response.request,
          response,
        ),
      );
    }
    return response;
  },
  (error: unknown) => {
    if (
      axios.isAxiosError(error) &&
      error.response?.status === 401 &&
      error.config?.headers.Authorization ===
        "Bearer " + useAuth.getState().token
    ) {
      useAuth.getState().clear();
      queryClient.clear();
    }
    return Promise.reject(error);
  },
);
export async function get<T>(path: string, params?: Record<string, unknown>) {
  return (await api.get<T>(path, { params })).data;
}
export function errorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    const body = error.response?.data;
    if (Array.isArray(body?.issues)) {
      return body.issues
        .map((issue: { field: string; code: string }) => t(issue.code))
        .join(" · ");
    }
    return body?.code
      ? t(body.code, body.params ?? {})
      : body?.message || t("api.unreachable");
  }
  return error instanceof Error ? error.message : t("api.failed");
}
export function useCommand<T = unknown>() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: async ({
      path,
      method = "POST",
      data,
    }: {
      path: string;
      method?: Method;
      data?: unknown;
    }) => (await api.request<T>({ url: path, method, data })).data,
    onSuccess: () => cache.invalidateQueries(),
  });
}
export function assetUrl(path: string | null) {
  if (!path) return undefined;
  return path.startsWith("/uploads/")
    ? new URL(api.defaults.baseURL!, location.origin).origin + path
    : path;
}
