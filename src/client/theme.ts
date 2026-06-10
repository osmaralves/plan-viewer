import { useCallback, useEffect, useState } from "react";

export type Theme = "light" | "dark" | "system";

export const THEME_STORAGE_KEY = "plan-viewer:theme";
const THEMES: Theme[] = ["light", "dark", "system"];

function isTheme(value: unknown): value is Theme {
  return typeof value === "string" && (THEMES as string[]).includes(value);
}

/** Read the persisted theme, defaulting to "system". Never throws. */
export function readStoredTheme(): Theme {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    return isTheme(raw) ? raw : "system";
  } catch {
    return "system";
  }
}

/** Resolve a theme to the concrete appearance to apply ("light" | "dark"). */
export function resolveTheme(theme: Theme): "light" | "dark" {
  if (theme !== "system") return theme;
  const prefersDark =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches;
  return prefersDark ? "dark" : "light";
}

/** The next theme in the light → dark → system cycle. */
export function nextTheme(theme: Theme): Theme {
  const index = THEMES.indexOf(theme);
  return THEMES[(index + 1) % THEMES.length]!;
}

/**
 * Theme state hook: light/dark/system with `prefers-color-scheme` for the
 * system option, a manual cycle toggle, and persistence in
 * `localStorage["plan-viewer:theme"]`. Applies the resolved appearance to the
 * document root via `data-theme`.
 */
export function useTheme() {
  const [theme, setThemeState] = useState<Theme>(() => readStoredTheme());

  const apply = useCallback((value: Theme) => {
    const resolved = resolveTheme(value);
    document.documentElement.setAttribute("data-theme", resolved);
  }, []);

  const setTheme = useCallback(
    (value: Theme) => {
      setThemeState(value);
      try {
        localStorage.setItem(THEME_STORAGE_KEY, value);
      } catch {
        // Persistence failure is non-fatal; the choice still applies in-memory.
      }
      apply(value);
    },
    [apply],
  );

  const toggleTheme = useCallback(() => {
    setTheme(nextTheme(theme));
  }, [theme, setTheme]);

  // Apply on mount and react to OS preference changes while in "system" mode.
  useEffect(() => {
    apply(theme);
    if (theme !== "system" || typeof window.matchMedia !== "function") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => apply("system");
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [theme, apply]);

  return { theme, setTheme, toggleTheme };
}
