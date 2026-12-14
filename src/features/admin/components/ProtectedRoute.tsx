import { Navigate, Outlet, useLocation } from "react-router-dom";
import PropTypes from "prop-types";
import { useTranslation } from "react-i18next";
import { useAdminSession } from "../hooks/useAdminSession";
function ProtectedRoute({ children }: { children?: React.ReactNode }) {
  const { t } = useTranslation();
  const location = useLocation();
  const { checking, authorized, denied, signedOut, retry } = useAdminSession(
    location.pathname,
  );
  if (signedOut || denied) {
    return (
      <Navigate
        to="/admin/login"
        replace
        state={{
          from: location,
          adminOnly: denied,
        }}
      />
    );
  }
  if (authorized) return children ?? <Outlet />;
  return (
    <main className="authCallbackPage">
      <div className="authCallbackPanel">
        {checking ? (
          <p role="status">{t("admin.checkingAccess")}</p>
        ) : (
          <>
            <p role="alert">{t("admin.accessCheckFailed")}</p>
            <button className="btn" type="button" onClick={retry}>
              {t("admin.retry")}
            </button>
          </>
        )}
      </div>
    </main>
  );
}
ProtectedRoute.propTypes = {
  children: PropTypes.node,
};
export default ProtectedRoute;
