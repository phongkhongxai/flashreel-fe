import { useTranslation } from "react-i18next";

export default function PolicyCenter() {
  const { t } = useTranslation();
  return (
    <article className="card admin-policy-document">
      <header>
        <h2>{t("policy.editorTitle")}</h2>
        <span className="badge statusPill">v1.2</span>
      </header>
      <p>{t("policy.editorContent")}</p>
    </article>
  );
}
