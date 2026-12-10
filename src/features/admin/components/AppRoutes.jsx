import styles from "./Admin.module.css";
import { Link, Route, Routes } from "react-router-dom";
import { useTranslation } from "react-i18next";
import LoginPage from "../../../pages/LoginPage.jsx";
import AuthenticatePage from "../../../pages/AuthenticatePage.jsx";
import ProtectedRoute from "./ProtectedRoute.jsx";
import AdminDashboard from "./AdminDashboard.jsx";
import AdminNotifications from "./AdminNotifications.jsx";
import AdminSounds from "./AdminSounds.jsx";
import AdminLayout from "./AdminLayout.jsx";
import PolicyCenter from "./PolicyCenter.jsx";
function AppRoutes({ theme, toggleTheme }) {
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
