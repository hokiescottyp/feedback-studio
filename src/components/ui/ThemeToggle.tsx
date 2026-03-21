"use client";

import { useTheme, type ThemePreference } from "@/app/ThemeProvider";

const options: { value: ThemePreference; label: string; title: string }[] = [
  { value: "light", label: "☀︎", title: "Light" },
  { value: "dark",  label: "☽", title: "Dark"  },
  { value: "auto",  label: "⬡", title: "Auto (match device)" },
];

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();

  return (
    <div
      className="flex items-center rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden text-xs"
      role="group"
      aria-label="Color theme"
    >
      {options.map(({ value, label, title }) => (
        <button
          key={value}
          title={title}
          onClick={() => setTheme(value)}
          className={`px-2 py-1 transition-colors ${
            theme === value
              ? "bg-gray-900 text-white dark:bg-gray-100 dark:text-gray-900"
              : "text-gray-500 hover:text-gray-800 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-gray-200 dark:hover:bg-gray-800"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
