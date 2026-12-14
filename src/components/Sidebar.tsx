import { useTranslation } from "react-i18next";
import { Bell, FileText, Music2, Play, Video } from "lucide-react";
import { NavLink } from "react-router-dom";
export default function Sidebar({ onReview }: { onReview?: () => void }) {
  const { t } = useTranslation();
  const items = [
    ["/admin", Video, t("nav.review")],
    ["/admin/notifications", Bell, t("notifications.adminTitle")],
    ["/admin/sounds", Music2, t("sounds.library")],
    ["/admin/policies", FileText, t("nav.policies")],
  ] as const;
  return (
    <aside className="side">
      <div className="brand">
        <div className="mark">
          <Play size={18} fill="currentColor" />
        </div>
        <span>{t("app.brand")}</span>
      </div>
      <nav className="nav" aria-label={t("admin.navigation")}>
        {items.map(([path, Icon, label]) => (
          <NavLink
            end
            key={path}
            to={path}
            className={({ isActive }) => (isActive ? "on" : undefined)}
            onClick={path === "/admin" ? onReview : undefined}
          >
            <Icon size={18} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
