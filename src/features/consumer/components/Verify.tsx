import { requestErrorDetails } from "../../../utils/requestError";
import { useTranslation } from "react-i18next";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { verifyEmailCode, resendCode } from "../../../services/authApi";
export default function Verify() {
  const { t } = useTranslation();
  const nav = useNavigate(),
    location = useLocation(),
    [email, setEmail] = useState(location.state?.email || ""),
    [code, setCode] = useState(""),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  return (
    <div className="fr-page fr-form-page">
      <Link className="fr-back" to="/register">
        <ArrowLeft size={16} />
        {t("consumer.common.back")}
      </Link>
      <h1>{t("consumer.verify.title")}</h1>
      <p>{t("consumer.verify.description")}</p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setError("");
          try {
            await verifyEmailCode(email, code);
            nav("/login", { state: { from: location.state?.from } });
          } catch (err) {
            setError((requestErrorDetails(err).message ?? ""));
          }
        }}
      >
        <label>
          {t("consumer.common.email")}
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label>
          {t("consumer.common.code")}
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            required
          />
        </label>
        {error && <p className="fr-error">{error}</p>}
        {message && <p>{message}</p>}
        <button className="fr-primary">{t("consumer.verify.submit")}</button>
        <button
          type="button"
          className="fr-outline"
          onClick={async () => {
            try {
              await resendCode(email);
              setMessage(t("consumer.verify.requested"));
            } catch (err) {
              setError((requestErrorDetails(err).message ?? ""));
            }
          }}
        >
          {t("consumer.verify.resend")}
        </button>
      </form>
    </div>
  );
}
