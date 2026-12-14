import { Bell } from "lucide-react";
import { NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";

export default function NotificationLink({ count }: { count: number }) {
  const { t } = useTranslation();
  return (
    <NavLink to="/notifications" className="fr-notice-link">
      <span className="fr-notice-icon">
        <Bell />
        {count > 0 && (
          <sup aria-label={t("notifications.unread") + " " + count}>
            {count > 99 ? "99+" : count}
          </sup>
        )}
      </span>
      <span>{t("notifications.title")}</span>
    </NavLink>
  );
}
