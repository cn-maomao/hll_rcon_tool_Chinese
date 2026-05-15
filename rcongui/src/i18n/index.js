import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";

// Import translation files
import enCommon from "./locales/en/common.json";
import enDashboard from "./locales/en/dashboard.json";
import enViews from "./locales/en/views.json";
import enRecords from "./locales/en/records.json";
import enSettings from "./locales/en/settings.json";
import enStats from "./locales/en/stats.json";

import zhCommon from "./locales/zh/common.json";
import zhDashboard from "./locales/zh/dashboard.json";
import zhViews from "./locales/zh/views.json";
import zhRecords from "./locales/zh/records.json";
import zhSettings from "./locales/zh/settings.json";
import zhStats from "./locales/zh/stats.json";

const resources = {
  en: {
    common: enCommon,
    dashboard: enDashboard,
    views: enViews,
    records: enRecords,
    settings: enSettings,
    stats: enStats,
  },
  zh: {
    common: zhCommon,
    dashboard: zhDashboard,
    views: zhViews,
    records: zhRecords,
    settings: zhSettings,
    stats: zhStats,
  },
};

const SUPPORTED_LANGUAGES = Object.keys(resources);

function normalizeLanguage(lang) {
  if (!lang) {
    return null;
  }

  const lowerLang = lang.toLowerCase();
  const exactMatch = SUPPORTED_LANGUAGES.find((item) => item === lowerLang);
  if (exactMatch) {
    return exactMatch;
  }

  const baseLang = lowerLang.split("-")[0];
  return SUPPORTED_LANGUAGES.find((item) => item === baseLang) ?? null;
}

i18n.availableLanguages = SUPPORTED_LANGUAGES;
i18n.serverLanguage = null;

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    fallbackLng: "en",
    defaultNS: "common",
    ns: ["common", "dashboard", "views", "records", "settings", "stats"],

    interpolation: {
      escapeValue: false, // React already handles XSS
    },

    detection: {
      // Order of language detection
      order: ["localStorage", "navigator", "htmlTag"],
      // Cache user language selection
      caches: ["localStorage"],
      lookupLocalStorage: "crcon.language",
    },

    react: {
      useSuspense: false,
    },
  });

// 从服务器获取全局语言设置
export async function loadServerLanguage() {
  try {
    const response = await fetch("/api/get_rcon_server_settings_config");
    const data = await response.json();
    const serverLang = normalizeLanguage(data?.result?.global_language);

    if (!serverLang) {
      return;
    }

    i18n.serverLanguage = serverLang;

    if (i18n.language !== serverLang) {
      await i18n.changeLanguage(serverLang);
    }

    localStorage.setItem("crcon.language", serverLang);
  } catch (error) {
    console.error("Failed to load server language:", error);
  }
}

export default i18n;
