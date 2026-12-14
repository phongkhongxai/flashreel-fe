import type { Theme } from "./useTheme";
import { Moon, Sun } from "lucide-react";
import { useTranslation } from "react-i18next";
export default function ThemeToggle({ theme, onToggle, compact = false }: { theme: Theme; onToggle: () => void; compact?: boolean }) {
  const { t } = useTranslation();
  const label = t(theme === "dark" ? "theme.light" : "theme.dark");
  const Icon = theme === "dark" ? Sun : Moon;
  return <button type="button" className={compact ? "theme-toggle theme-toggle-compact" : "theme-toggle"} onClick={onToggle} aria-label={label} title={label}>
    <Icon size={18} /><span>{label}</span>
  </button>;
}

