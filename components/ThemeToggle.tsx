"use client";

import { useEffect, useState } from "react";

const STORAGE_KEY = "mir4-theme";
type Theme = "dark" | "pastel";

export function ThemeToggle({ className }: { className?: string }) {
  const [theme, setTheme] = useState<Theme>("dark");

  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === "pastel" ? "pastel" : "dark");
  }, []);

  function toggleTheme() {
    const next: Theme = theme === "pastel" ? "dark" : "pastel";
    setTheme(next);
    if (next === "pastel") document.documentElement.dataset.theme = "pastel";
    else delete document.documentElement.dataset.theme;
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Storage can be unavailable; the toggle still works for this visit.
    }
  }

  const isPastel = theme === "pastel";

  return (
    <button
      type="button"
      className={`theme-toggle${className ? ` ${className}` : ""}`}
      aria-pressed={isPastel}
      aria-label={isPastel ? "Switch to dark theme" : "Switch to pastel theme"}
      title={isPastel ? "Switch to dark theme" : "Switch to pastel theme"}
      onClick={toggleTheme}
    >
      <span className="theme-toggle-icon" aria-hidden="true">
        {isPastel ? "☾" : "☀"}
      </span>
      <span>{isPastel ? "Dark" : "Pastel"}</span>
    </button>
  );
}
