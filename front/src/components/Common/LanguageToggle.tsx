import React from "react";
import { useTranslation } from "../../hooks/useTranslation";

export const LanguageToggle: React.FC = () => {
  const { language, setLanguage, t } = useTranslation();

  return (
    <label className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700">
      <select
        value={language}
        onChange={(event) =>
          setLanguage(event.target.value as "en" | "fr" | "ar")
        }
        className="flex gap-2.5 bg-transparent pr-5 text-xs font-semibold text-slate-700 outline-none"
        aria-label={t("commonLanguage")}
        title={t("commonLanguage")}
      >
        <option value="en">
          <span>🇺🇸 </span> {t("commonEnglish")}
        </option>
        <option value="fr">
          <span>🇫🇷 </span> {t("commonFrench")}
        </option>
        <option value="ar">
          <span>🇹🇳 </span> {t("commonArabic")}
        </option>
      </select>
    </label>
  );
};
