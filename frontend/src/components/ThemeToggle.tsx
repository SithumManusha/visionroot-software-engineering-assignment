"use client";

import { useSyncExternalStore } from "react";

type Theme = "light" | "dark";
const KEY = "srms_theme";

// The current theme lives on <html class="dark">. A tiny store lets React re-render when it changes.
const listeners = new Set<() => void>();
const getTheme = (): Theme => (document.documentElement.classList.contains("dark") ? "dark" : "light");
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export function setTheme(theme: Theme) {
  document.documentElement.classList.toggle("dark", theme === "dark");
  localStorage.setItem(KEY, theme);
  listeners.forEach((fn) => fn());
}

/** Runs before React loads (inlined in <head>) so the page never flashes the wrong theme. */
export const themeInitScript = `(function(){try{var t=localStorage.getItem('${KEY}');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.classList.add('dark')}}catch(e){}})();`;

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, getTheme, () => "light" as Theme);
  const next = theme === "dark" ? "light" : "dark";
  return (
    <button
      onClick={() => setTheme(next)}
      className="btn-secondary px-2.5 py-1.5"
      aria-label={`Switch to ${next} mode`}
      title={`Switch to ${next} mode`}
    >
      {theme === "dark" ? "☀️" : "🌙"}
    </button>
  );
}
