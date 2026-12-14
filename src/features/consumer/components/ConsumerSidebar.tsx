import type { ThemeProps } from "../../../theme/useTheme";
import type { Location } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Link, NavLink } from "react-router-dom";
import { Home, Search } from "lucide-react";
import { MessageCircle } from "lucide-react";
import { Plus } from "lucide-react";
import { Clapperboard } from "lucide-react";
import { UserRound } from "lucide-react";
import Brand from "../components/Brand";
import PropTypes from "prop-types";
import LanguageSelector from "./LanguageSelector";
import ThemeToggle from "../../../theme/ThemeToggle";
function ConsumerSidebar({ loc, requireUser, chatEnabled, unread, theme, toggleTheme, notices }: ThemeProps & { loc: Location; requireUser: (path: string) => void; chatEnabled: boolean; unread: number; notices?: React.ReactNode }) {
  const { t } = useTranslation();
  return (
    <aside className="fr-sidebar">
      <Brand />
      <p className="fr-side-label">{t("consumer.nav.explore")}</p>
      <nav>
        {notices}
        <Link to="/" className={loc.pathname === "/" ? "active" : ""}>
          <Home />
          <span>{t("consumer.common.home")}</span>
        </Link>
        <NavLink to="/search">
          <Search />
          <span>{t("reelSearch.title")}</span>
        </NavLink>
        {chatEnabled && <Link to="/messages" className={loc.pathname.startsWith("/messages") ? "active" : ""}>
          <MessageCircle />
          <span>{t("chat.title")} {unread || ""}</span>
        </Link>}
        <a
          href="/upload"
          onClick={(e) => {
            e.preventDefault();
            requireUser("/upload");
          }}
        >
          <Plus />
          <span>{t("consumer.common.upload")}</span>
        </a>
        <a
          href="/my-videos"
          onClick={(e) => {
            e.preventDefault();
            requireUser("/my-videos");
          }}
        >
          <Clapperboard />
          <span>{t("consumer.common.myVideos")}</span>
        </a>
        <a
          href="/profile"
          onClick={(e) => {
            e.preventDefault();
            requireUser("/profile");
          }}
        >
          <UserRound />
          <span>{t("consumer.common.profile")}</span>
        </a>
      </nav>
      <div className="fr-side-footer">
        <ThemeToggle theme={theme} onToggle={toggleTheme} />
        <LanguageSelector />
        <div className="fr-side-bottom">
          <p>{t("consumer.nav.tagline")}</p>
          <small>© 2026 FlashReel</small>
        </div>
      </div>
    </aside>
  );
}
ConsumerSidebar.propTypes = {
  loc: PropTypes.object,
  requireUser: PropTypes.func,
};
export default ConsumerSidebar;
