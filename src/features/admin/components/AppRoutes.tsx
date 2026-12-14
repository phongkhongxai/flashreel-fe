import type { ThemeProps } from "../../../theme/useTheme";
import styles from "./Admin.module.css";
import { Link, Route, Routes } from "react-router-dom";
import { useTranslation } from "react-i18next";
import LoginPage from "../../../pages/LoginPage";
import AuthenticatePage from "../../../pages/AuthenticatePage";
import ProtectedRoute from "./ProtectedRoute";
import AdminDashboard from "./AdminDashboard";
import AdminNotifications from "./AdminNotifications";
import AdminSounds from "./AdminSounds";
import AdminLayout from "./AdminLayout";
import PolicyCenter from "./PolicyCenter";
function AppRoutes({ theme, toggleTheme }: ThemeProps) {
  const { t } = useTranslation();
  const appearance = { theme, toggleTheme };
  return (
    <div className={styles.scope}>
      <Routes>
        <Route path="/admin/login" element={<LoginPage {...appearance} />} />
        <Route path="/authenticate" element={<AuthenticatePage />} />
        <Route path="/mobile/oauth/callback" element={<AuthenticatePage />} />
        <Route element={<ProtectedRoute />}>
          <Route path="/admin" element={<AdminDashboard {...appearance} />} />
          <Route
            path="/admin/notifications"
            element={
              <AdminLayout
                title={t("notifications.adminTitle")}
                {...appearance}
              >
                <AdminNotifications />
              </AdminLayout>
            }
          />
          <Route
            path="/admin/sounds"
            element={
              <AdminLayout title={t("sounds.library")} {...appearance}>
                <AdminSounds />
              </AdminLayout>
            }
          />
          <Route
            path="/admin/policies"
            element={
              <AdminLayout title={t("nav.policies")} {...appearance}>
                <PolicyCenter />
              </AdminLayout>
            }
          />
          <Route
            path="/admin/*"
            element={
              <AdminLayout title={t("admin.notFound")} {...appearance}>
                <Link className="btn" to="/admin">
                  {t("notifications.adminBack")}
                </Link>
              </AdminLayout>
            }
          />
        </Route>
      </Routes>
    </div>
  );
}
export default AppRoutes;
