import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { LANGUAGE_STORAGE_KEY } from "../../../i18n";
import { useAuth } from "../../../auth";
function useHeader() {
  const { t, i18n } = useTranslation();
  const { logout, user } = useAuth();
  const navigate = useNavigate();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  function changeLanguage(event: React.ChangeEvent<HTMLSelectElement>) {
    const nextLanguage = event.target.value;
    i18n.changeLanguage(nextLanguage);
    localStorage.setItem(LANGUAGE_STORAGE_KEY, nextLanguage);
  }
  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await logout().catch(() =>
        window.alert(
          t("admin.logoutWarning"),
        ),
      );
      navigate("/admin/login", {
        replace: true,
      });
    } finally {
      setIsLoggingOut(false);
    }
  }
  return {
    t,
    i18n,
    user,
    isLoggingOut,
    changeLanguage,
    handleLogout,
  };
}
export default useHeader;
