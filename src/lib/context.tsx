"use client";

import { createContext, useContext, useSyncExternalStore, ReactNode } from "react";

type Theme = "dark" | "light";

/** The site's theme. The staff dashboard's language lives in admin-language.tsx, under /admin only. */
interface AppContextType {
  /** The theme on screen: the guest's saved choice, else light (the device setting is not followed). */
  theme: Theme;
  /** Switches the theme and remembers the choice in this browser. */
  setTheme: (t: Theme) => void;
}

const AppContext = createContext<AppContextType>({
  theme: "light",
  setTheme: () => {},
});

/** The theme the page shows: <html data-theme> (the saved choice, else light). */
function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function subscribeToTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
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

  return <AppContext.Provider value={{ theme, setTheme: applyTheme }}>{children}</AppContext.Provider>;
}

export function useApp() {
  return useContext(AppContext);
}
