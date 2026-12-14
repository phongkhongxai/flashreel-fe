import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import PropTypes from "prop-types";
function Guard({ user, children, requireUser }: { user: object | null; children: React.ReactNode; requireUser: (path: string) => void }) {
  const { t } = useTranslation();
  const loc = useLocation();
  return user ? (
    children
  ) : (
    <div className="fr-page fr-empty">
      <h2>{t("consumer.auth.loginRequired")}</h2>
      <p>{t("consumer.auth.join")}</p>
      <button className="fr-primary" onClick={() => requireUser(loc.pathname + loc.search + loc.hash)}>
        {t("consumer.common.login")}
      </button>
    </div>
  );
}
Guard.propTypes = {
  user: PropTypes.object,
  children: PropTypes.node,
  requireUser: PropTypes.func,
};
export default Guard;
