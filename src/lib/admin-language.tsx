"use client";

import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { Lang, t as translate } from "./i18n";

/**
 * The staff dashboard's language (English or Hindi). It lives under /admin only, so guest pages never download the
 * dashboard's translations; the public site is English-only. Outside the provider, `t` answers in English.
 */
interface AdminLanguage {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string) => string;
}

const AdminLanguageContext = createContext<AdminLanguage>({
  lang: "en",
  setLang: () => {},
  t: key => translate("en", key),
});

export function AdminLanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>("en");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      let savedLang: Lang | null = null;
      try {
        savedLang = localStorage.getItem("lang") as Lang;
      } catch {
        /* Preferences remain usable when storage is unavailable. */
      }
      if (savedLang === "en" || savedLang === "hi") setLang(savedLang);
      setReady(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  // The dashboard sets <html lang> itself while it is open.
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem("lang", lang);
    } catch {
      /* Storage is optional. */
    }
  }, [lang, ready]);

  const t = (key: string) => translate(lang, key);

  return <AdminLanguageContext.Provider value={{ lang, setLang, t }}>{children}</AdminLanguageContext.Provider>;
}

export function useAdminLanguage() {
  return useContext(AdminLanguageContext);
}
