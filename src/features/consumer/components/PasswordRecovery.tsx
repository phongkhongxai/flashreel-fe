import { requestErrorDetails } from "../../../utils/requestError";
import { useTranslation } from "react-i18next";
import { useState } from "react";
import { Link } from "react-router-dom";
import { forgotPassword, resetPassword } from "../../../services/authApi";
export default function PasswordRecovery() {
  const { t } = useTranslation();
  const [email, setEmail] = useState(""),
    [code, setCode] = useState(""),
    [password, setPassword] = useState(""),
    [message, setMessage] = useState(""),
    [error, setError] = useState(""),
    [requested, setRequested] = useState(false);
  return (
    <div className="fr-page fr-form-page">
      <Link className="fr-back" to="/login">
        {t("consumer.recovery.back")}
      </Link>
      <h1>{t("consumer.recovery.title")}</h1>
      <p>{t("consumer.recovery.description")}</p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setError("");
          try {
            if (!requested) {
              await forgotPassword(email);
              setRequested(true);
              setMessage(t("consumer.recovery.requested"));
            } else {
              await resetPassword(email, code, password);
              setMessage(t("consumer.recovery.success"));
            }
          } catch (err) {
            setError((requestErrorDetails(err).message ?? "") || t("consumer.recovery.failed"));
          }
        }}
      >
        <label>
          {t("consumer.common.email")}
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        {requested && (
          <>
            <label>
              {t("consumer.common.code")}
              <input
                required
                inputMode="numeric"
                pattern="[0-9]{6}"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </label>
            <label>
              {t("consumer.recovery.newPassword")}
              <input
                type="password"
                required
                minLength={8}
                maxLength={50}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
          </>
        )}
        {error && <p className="fr-error">{error}</p>}
        {message && <p>{message}</p>}
        <button className="fr-primary">
          {requested
            ? t("consumer.recovery.title")
            : t("consumer.recovery.requestCode")}
        </button>
      </form>
    </div>
  );
}
