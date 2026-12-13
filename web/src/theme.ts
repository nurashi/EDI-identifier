import { useCallback, useSyncExternalStore } from "react";

export type Theme = "light" | "dark";

const KEY = "edi-theme";
const DARK = "(prefers-color-scheme: dark)";
const listeners = new Set<() => void>();

function systemTheme(): Theme {
  return typeof matchMedia === "function" && !matchMedia(DARK).matches ? "light" : "dark";
}

function currentTheme(): Theme {
  const chosen = document.documentElement.dataset.theme;
  return chosen === "light" || chosen === "dark" ? chosen : systemTheme();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const media = typeof matchMedia === "function" ? matchMedia(DARK) : undefined;
  media?.addEventListener("change", listener);
  return () => {
    listeners.delete(listener);
    media?.removeEventListener("change", listener);
  };
}

export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(KEY, theme);
  } catch {}
  listeners.forEach((listener) => listener());
}

export function useTheme(): [Theme, () => void] {
  const theme = useSyncExternalStore(subscribe, currentTheme, () => "dark" as const);
  const toggle = useCallback(() => setTheme(currentTheme() === "dark" ? "light" : "dark"), []);
  return [theme, toggle];
}
