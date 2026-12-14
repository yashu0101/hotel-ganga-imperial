"use client";

import { createContext, useContext, useEffect, useSyncExternalStore, ReactNode } from "react";

type Theme = "dark" | "light";

/** The site's theme. The staff dashboard's language lives in admin-language.tsx, under /admin only. */
interface AppContextType {
  /** The theme on screen: the guest's saved choice, else the device setting. */
  theme: Theme;
  /** Switches the theme and remembers the choice in this browser. */
  setTheme: (t: Theme) => void;
}

const AppContext = createContext<AppContextType>({
  theme: "light",
  setTheme: () => {},
});

const DARK_QUERY = "(prefers-color-scheme: dark)";

/** The theme the page shows: <html data-theme> (a saved choice), else the device preference. */
function currentTheme(): Theme {
  const chosen = document.documentElement.dataset.theme;
  if (chosen === "light" || chosen === "dark") return chosen;
  return window.matchMedia(DARK_QUERY).matches ? "dark" : "light";
}

function subscribeToTheme(onChange: () => void) {
  const media = window.matchMedia(DARK_QUERY);
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  media.addEventListener("change", onChange);
  return () => {
    observer.disconnect();
    media.removeEventListener("change", onChange);
  };
}

function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  try {
    localStorage.setItem("theme", theme);
  } catch {
    /* Storage is optional: the choice lasts for this page view. */
  }
}

export function AppProvider({ children }: { children: ReactNode }) {
  // The server renders the light theme's controls; the browser corrects them right after hydration.
  const theme = useSyncExternalStore(subscribeToTheme, currentTheme, () => "light" as Theme);

  // Without a saved choice, follow the device when its setting changes while the page is open.
  useEffect(() => {
    const media = window.matchMedia(DARK_QUERY);
    const follow = () => {
      let saved: string | null = null;
      try {
        saved = localStorage.getItem("theme");
      } catch {
        /* No storage: nothing was saved. */
      }
      if (saved !== "light" && saved !== "dark") {
        const next = media.matches ? "dark" : "light";
        document.documentElement.dataset.theme = next;
        document.documentElement.style.colorScheme = next;
      }
    };
    media.addEventListener("change", follow);
    return () => media.removeEventListener("change", follow);
  }, []);

  return <AppContext.Provider value={{ theme, setTheme: applyTheme }}>{children}</AppContext.Provider>;
}

export function useApp() {
  return useContext(AppContext);
}
