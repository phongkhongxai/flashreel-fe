import { useEffect, useState } from "react";
const key = "flashreel-theme";
export type Theme = "light" | "dark";
export type ThemeProps = { theme: Theme; toggleTheme: () => void };
function initialTheme(): Theme {
  try {
    const saved = localStorage.getItem(key);
    if (saved === "dark" || saved === "light") return saved;
  } catch {}
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}
export function useTheme() {
  const [theme, setTheme] = useState(initialTheme);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    try { localStorage.setItem(key, theme); } catch {}
  }, [theme]);
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === key && (event.newValue === "dark" || event.newValue === "light")) setTheme(event.newValue);
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  return { theme, toggleTheme: () => setTheme((value) => value === "dark" ? "light" : "dark") };
}

