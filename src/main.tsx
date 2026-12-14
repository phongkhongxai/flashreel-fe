import { lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, useLocation } from "react-router-dom";
import { Provider } from "react-redux";
import { createAppStore } from "./store";
import { useTranslation } from "react-i18next";
import Consumer from "./features/consumer/components/Consumer";
import "./i18n";
import { useTheme } from "./theme/useTheme";
import "./theme/theme.css";

const AdminRoutes = lazy(() => import("./features/admin/components/AppRoutes"));

function AdminLoading() {
  const { t } = useTranslation();
  return (
    <main style={{ display: "grid", minHeight: "100dvh", placeItems: "center" }}>
      <p role="status">{t("consumer.common.loading")}</p>
    </main>
  );
}

function Root() {
  const { pathname } = useLocation();
  const { theme, toggleTheme } = useTheme();
  return pathname.startsWith("/admin") ||
    pathname === "/authenticate" ||
    pathname === "/mobile/oauth/callback" ? (
    <Suspense fallback={<AdminLoading />}>
      <AdminRoutes theme={theme} toggleTheme={toggleTheme} />
    </Suspense>
  ) : (
    <Consumer theme={theme} toggleTheme={toggleTheme} />
  );
}
const store = createAppStore();
createRoot(document.getElementById("root") ?? (() => { throw new Error("Missing application root"); })()).render(
  <BrowserRouter>
    <Provider store={store}>
      <Root />
    </Provider>
  </BrowserRouter>,
);
