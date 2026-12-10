import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, useLocation } from "react-router-dom";
import { Provider } from "react-redux";
import { createAppStore } from "./store";
import AppRoutes from "./features/admin/components/AppRoutes";
import Consumer from "./features/consumer/components/Consumer";
import "./i18n";
import { useTheme } from "./theme/useTheme";
import ThemeToggle from "./theme/ThemeToggle";
import "./theme/theme.css";
function Root() {
  const { pathname } = useLocation();
  const { theme, toggleTheme } = useTheme();
  return pathname.startsWith("/admin") ||
    pathname === "/authenticate" ||
    pathname === "/mobile/oauth/callback" ? (
    <><div className="admin-theme-control"><ThemeToggle theme={theme} onToggle={toggleTheme} /></div><AppRoutes /></>
  ) : (
    <Consumer theme={theme} toggleTheme={toggleTheme} />
  );
}
const store = createAppStore();
createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <Provider store={store}>
      <Root />
    </Provider>
  </BrowserRouter>,
);
