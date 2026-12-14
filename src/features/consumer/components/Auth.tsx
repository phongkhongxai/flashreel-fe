import { requestErrorDetails } from "../../../utils/requestError";
import { Trans, useTranslation } from "react-i18next";
import { registerUser } from "../../../services/authApi";
import { startGoogleLogin } from "../services/googleOAuth";
import useAuth from "../hooks/useAuth";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import Brand from "../components/Brand";
import PropTypes from "prop-types";
function Auth({ login, register = false }: { login: (username: string, password: string) => Promise<void>; register?: boolean }) {
  const { t } = useTranslation();
  const { nav, loc, error, setError } = useAuth();
  return (
    <div className="fr-auth">
      <div className="fr-auth-visual">
        <Brand />
        <div>
          <span className="fr-eyebrow">{t("consumer.auth.eyebrow")}</span>
          <h1>
            <Trans
              i18nKey="consumer.auth.heading"
              components={{ br: <br />, i: <i /> }}
            />
          </h1>
          <p>{t("consumer.auth.description")}</p>
          <div className="fr-auth-art">
            ✦{" "}
            <span>
              {t("consumer.auth.yourStory")}
              <br />
              {t("consumer.auth.yourMoment")}
            </span>
          </div>
        </div>
        <small>{t("consumer.auth.copyright")}</small>
      </div>
      <div className="fr-auth-form">
        <Link className="fr-back" to="/">
          <ArrowLeft size={17} />
          {t("consumer.common.backHome")}
        </Link>
        <div>
          <span className="fr-eyebrow">{t("consumer.auth.welcome")}</span>
          <h1>
            {register
              ? t("consumer.auth.createAccount")
              : t("consumer.auth.greeting")}
          </h1>
          <p>
            {register
              ? t("consumer.auth.registerDescription")
              : t("consumer.auth.loginDescription")}
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setError("");
              const form = new FormData(e.currentTarget);
              try {
                if (register) {
                  const email = String(form.get("email")).trim();
                  await registerUser({
                    username: String(form.get("username")).trim(),
                    email,
                    displayName: String(form.get("displayName")).trim(),
                    password: String(form.get("password")),
                  });
                  nav("/verify-email", {
                    state: { from: loc.state?.from, email },
                  });
                } else
                  await login(
                    String(form.get("username")).trim(),
                    String(form.get("password")),
                  );
              } catch (error) {
                setError(
                  (requestErrorDetails(error).message ?? "") ||
                    t(
                      register
                        ? "consumer.auth.registerFailed"
                        : "consumer.auth.loginFailed",
                    ),
                );
              }
            }}
          >
            <label>
              {register
                ? t("consumer.auth.username")
                : t("consumer.auth.usernameEmail")}
              <input
                name="username"
                required
                placeholder={t("consumer.auth.usernamePlaceholder")}
              />
            </label>
            {register && (
              <>
                <label>
                  {t("consumer.common.email")}
                  <input
                    name="email"
                    type="email"
                    required
                    placeholder={t("consumer.auth.emailPlaceholder")}
                  />
                </label>
                <label>
                  {t("consumer.common.displayName")}
                  <input
                    name="displayName"
                    required
                    placeholder={t("consumer.auth.displayNamePlaceholder")}
                  />
                </label>
              </>
            )}
            <label>
              {t("consumer.common.password")}
              <input
                type="password"
                name="password"
                required
                minLength={register ? 8 : 1}
                placeholder={t("consumer.auth.passwordPlaceholder")}
              />
            </label>
            {error && <p className="fr-error">{error}</p>}
            <button className="fr-primary">
              {register
                ? t("consumer.auth.register")
                : t("consumer.common.login")}{" "}
              <span>→</span>
            </button>
          </form>
          {!register && (
            <>
              <div className="fr-or">{t("consumer.auth.or")}</div>
              <button
                className="fr-outline"
                type="button"
                onClick={async () => {
                  try {
                    await startGoogleLogin(loc.state?.from || "/");
                  } catch (error) {
                    setError((requestErrorDetails(error).message ?? ""));
                  }
                }}
              >
                {t("consumer.auth.google")}
              </button>
            </>
          )}
          {!register && (
            <p className="fr-auth-switch">
              <Link to="/forgot-password">{t("consumer.auth.forgot")}</Link>
            </p>
          )}
          <p className="fr-auth-switch">
            {register
              ? t("consumer.auth.existingAccount")
              : t("consumer.auth.newHere")}{" "}
            <Link to={register ? "/login" : "/register"} state={loc.state}>
              {register
                ? t("consumer.common.login")
                : t("consumer.auth.registerNow")}
            </Link>
          </p>
          <small>{t("consumer.auth.terms")}</small>
        </div>
      </div>
    </div>
  );
}
Auth.propTypes = {
  login: PropTypes.func,
  register: PropTypes.bool,
};
export default Auth;
