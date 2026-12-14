import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./locales/en.json";
import vi from "./locales/vi.json";
import zh from "./locales/zh.json";
export const LANGUAGE_STORAGE_KEY = "flashreel-admin-lang";
const supportedLanguages = ["en", "vi", "zh"];

function readLanguage() {
  try {
    const language = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (language && supportedLanguages.includes(language)) return language;
  } catch {}
  return "zh";
}

i18n.on("languageChanged", (language: string) => {
  if (typeof document !== "undefined") document.documentElement.lang = language;
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {}
});
i18n.use(initReactI18next).init({
  resources: {
    en: {
      translation: en,
    },
    vi: {
      translation: vi,
    },
    zh: {
      translation: zh,
    },
  },
  lng: readLanguage(),
  fallbackLng: "en",
  supportedLngs: supportedLanguages,
  interpolation: {
    escapeValue: false,
  },
});
export default i18n;
