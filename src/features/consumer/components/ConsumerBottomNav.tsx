import type { ThemeProps } from "../../../theme/useTheme";
import { useTranslation } from "react-i18next";
import { Link, NavLink } from "react-router-dom";
import { Home, Search } from "lucide-react";
import { MessageCircle } from "lucide-react";
import { Plus } from "lucide-react";
import { Clapperboard } from "lucide-react";
import { UserRound } from "lucide-react";
import PropTypes from "prop-types";
import LanguageSelector from "./LanguageSelector";
import ThemeToggle from "../../../theme/ThemeToggle";
function ConsumerBottomNav({ requireUser, chatEnabled, unread, theme, toggleTheme, notices }: ThemeProps & { requireUser: (path: string) => void; chatEnabled: boolean; unread: number; notices?: React.ReactNode }) {
  const { t } = useTranslation();
  return (
    <nav className="fr-bottom">
      <Link to="/">
        <Home />
        <span>{t("consumer.common.home")}</span>
      </Link>
      <NavLink to="/search">
        <Search />
        <span>{t("reelSearch.title")}</span>
      </NavLink>
      {chatEnabled && <Link to="/messages"><MessageCircle /><span>{t("chat.title")} {unread || ""}</span></Link>}
      {notices}
      <button onClick={() => requireUser("/upload")}>
        <span className="fr-plus">
          <Plus />
        </span>
        <span>{t("consumer.common.upload")}</span>
      </button>
      <button onClick={() => requireUser("/my-videos")}>
        <Clapperboard />
        <span>{t("consumer.common.myVideos")}</span>
      </button>
      <button onClick={() => requireUser("/profile")}>
        <UserRound />
        <span>{t("consumer.common.profile")}</span>
      </button>
      <LanguageSelector variant="navigation" />
      <ThemeToggle theme={theme} onToggle={toggleTheme} compact />
    </nav>
  );
}
ConsumerBottomNav.propTypes = {
  requireUser: PropTypes.func,
};
export default ConsumerBottomNav;
