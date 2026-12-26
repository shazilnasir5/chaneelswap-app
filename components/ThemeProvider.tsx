"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

export type ThemeChoice = "light" | "dark" | "system";

interface ThemeApi {
  choice: ThemeChoice;
  resolved: "light" | "dark";
  setChoice: (c: ThemeChoice) => void;
}

const ThemeContext = createContext<ThemeApi>({
  choice: "system",
  resolved: "light",
  setChoice: () => {},
});

export function useTheme() {
  return useContext(ThemeContext);
}

function resolve(choice: ThemeChoice): "light" | "dark" {
  if (choice === "system") {
    return typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }
  return choice;
}

function apply(resolved: "light" | "dark") {
  const el = document.documentElement;
  el.dataset.theme = resolved;
  el.classList.toggle("dark", resolved === "dark");
  el.style.colorScheme = resolved;
}

export default function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [choice, setChoiceState] = useState<ThemeChoice>("system");
  const [resolved, setResolved] = useState<"light" | "dark">("light");

  useEffect(() => {
    const saved = (localStorage.getItem("cs-theme") as ThemeChoice | null) ?? "system";
    setChoiceState(saved);
    const r = resolve(saved);
    setResolved(r);
    apply(r);
  }, []);

  useEffect(() => {
    if (choice !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      const r = resolve("system");
      setResolved(r);
      apply(r);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [choice]);

  const setChoice = useCallback((c: ThemeChoice) => {
    setChoiceState(c);
    localStorage.setItem("cs-theme", c);
    const r = resolve(c);
    setResolved(r);
    apply(r);
  }, []);

  return <ThemeContext.Provider value={{ choice, resolved, setChoice }}>{children}</ThemeContext.Provider>;
}

/** Inline script (string) injected in <head> to set the theme before first paint. */
export const themeInitScript = `(function(){try{var c=localStorage.getItem('cs-theme')||'system';var d=c==='dark'||(c==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);var el=document.documentElement;el.dataset.theme=d?'dark':'light';el.classList.toggle('dark',d);el.style.colorScheme=d?'dark':'light';}catch(e){}})();`;
