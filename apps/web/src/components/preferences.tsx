"use client";

import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from "react";
import { translate, type CopyKey, type Locale } from "@/lib/i18n";

type Theme = "light" | "dark";
const eventName = "nabz-preference";
let memoryLocale: Locale = "en";
let memoryTheme: Theme = "light";

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(eventName, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(eventName, callback);
  };
}

function getLocale(): Locale {
  try {
    const saved = localStorage.getItem("nabz-locale");
    return saved === "hi" || saved === "en" ? saved : memoryLocale;
  } catch {
    return memoryLocale;
  }
}

function getTheme(): Theme {
  try {
    const saved = localStorage.getItem("nabz-theme");
    return saved === "dark" || saved === "light" ? saved : memoryTheme;
  } catch {
    return memoryTheme;
  }
}

function setLocale(value: Locale) {
  memoryLocale = value;
  try { localStorage.setItem("nabz-locale", value); } catch { /* In-memory preference remains available. */ }
  window.dispatchEvent(new Event(eventName));
}

function setTheme(value: Theme) {
  memoryTheme = value;
  try { localStorage.setItem("nabz-theme", value); } catch { /* In-memory preference remains available. */ }
  window.dispatchEvent(new Event(eventName));
}

type Preferences = {
  locale: Locale; theme: Theme;
  setLocale: (locale: Locale) => void;
  setTheme: (theme: Theme) => void;
  t: (key: CopyKey) => string;
};
const PreferencesContext = createContext<Preferences | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const locale = useSyncExternalStore(subscribe, getLocale, () => "en" as Locale);
  const theme = useSyncExternalStore(subscribe, getTheme, () => "light" as Theme);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dataset.theme = theme;
  }, [locale, theme]);

  return (
    <PreferencesContext.Provider value={{
      locale, theme, setLocale, setTheme, t: (key) => translate(locale, key),
    }}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const context = useContext(PreferencesContext);
  if (!context) throw new Error("PreferencesProvider is required");
  return context;
}
