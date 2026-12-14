import type { ThemeProps } from "../theme/useTheme";
import useHeader from "../features/admin/hooks/useHeader";
import PropTypes from "prop-types";
import { Languages, LogOut, Search } from "lucide-react";
import ThemeToggle from "../theme/ThemeToggle";
export default function Header({
  title,
  search,
  onSearch,
  theme,
  toggleTheme,
}: ThemeProps & { title: string; search?: string; onSearch?: (value: string) => void }) {
  const { t, i18n, user, isLoggingOut, changeLanguage, handleLogout } =
    useHeader();
  return (
    <header className="top">
      <div className="admin-title">
        <h1>{title}</h1>
        <div className="lang">
          {user
            ? t("auth.signedInAs", {
                name:
                  user.displayName ||
                  user.nickname ||
                  user.username ||
                  user.email,
              })
            : t("app.subtitle")}
        </div>
      </div>
      <div className="tools">
        {onSearch && (
          <label className="searchBox">
            <Search size={17} />
            <input
              value={search}
              type="search"
              aria-label={t("search.placeholder")}
              onChange={(event) => onSearch(event.target.value)}
              placeholder={t("search.placeholder")}
              disabled={isLoggingOut}
            />
          </label>
        )}
        <label className="selectBox">
          <Languages size={17} />
          <select
            aria-label={t("language.label")}
            value={i18n.resolvedLanguage || i18n.language}
            onChange={changeLanguage}
            disabled={isLoggingOut}
          >
            <option value="en">{t("language.english")}</option>
            <option value="vi">{t("language.vietnamese")}</option>
            <option value="zh">{t("language.chinese")}</option>
          </select>
        </label>
        <ThemeToggle theme={theme} onToggle={toggleTheme} compact />
        <button
          className="iconBtn"
          title={isLoggingOut ? t("button.loggingOut") : t("button.logout")}
          aria-label={
            isLoggingOut ? t("button.loggingOut") : t("button.logout")
          }
          disabled={isLoggingOut}
          onClick={handleLogout}
        >
          <LogOut size={18} />
        </button>
      </div>
    </header>
  );
}
Header.propTypes = {
  title: PropTypes.string.isRequired,
  theme: PropTypes.string,
  toggleTheme: PropTypes.func,
  search: PropTypes.string,
  onSearch: PropTypes.func,
};
