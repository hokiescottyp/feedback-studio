"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { SessionProvider as NextAuthSessionProvider } from "next-auth/react";
import type { Session } from "next-auth";

export type ThemePreference = "light" | "dark" | "auto";

interface ThemeContextValue {
  theme: ThemePreference;
  setTheme: (t: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "auto",
  setTheme: () => {},
});

export function useTheme() {
  return useContext(ThemeContext);
}

function applyTheme(pref: ThemePreference) {
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const isDark = pref === "dark" || (pref === "auto" && prefersDark);
  document.documentElement.classList.toggle("dark", isDark);
}

export function SessionProvider({
  children,
  session,
}: {
  children: React.ReactNode;
  session: Session | null;
}) {
  const [theme, setThemeState] = useState<ThemePreference>("auto");

  // Read stored preference on mount
  useEffect(() => {
    const stored = localStorage.getItem("theme") as ThemePreference | null;
    const initial = stored ?? "auto";
    setThemeState(initial);
    applyTheme(initial);
  }, []);

  // Re-apply whenever preference changes; also listen to system changes in auto mode
  useEffect(() => {
    applyTheme(theme);
    localStorage.setItem("theme", theme);

    if (theme === "auto") {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      const handler = () => applyTheme("auto");
      mq.addEventListener("change", handler);
      return () => mq.removeEventListener("change", handler);
    }
  }, [theme]);

  const setTheme = (t: ThemePreference) => setThemeState(t);

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      <NextAuthSessionProvider session={session}>
        {children}
      </NextAuthSessionProvider>
    </ThemeContext.Provider>
  );
}
