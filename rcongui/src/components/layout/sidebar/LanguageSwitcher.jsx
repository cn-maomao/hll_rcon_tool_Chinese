import { useTranslation } from "react-i18next";
import {
  ToggleButton,
  ToggleButtonGroup,
} from "@mui/material";

const LANGUAGES = [
  { code: "en", label: "EN" },
  { code: "zh", label: "中" },
];

const LanguageSwitcher = () => {
  const { i18n } = useTranslation();

  const handleLanguageChange = (event, newLang) => {
    if (newLang !== null) {
      i18n.changeLanguage(newLang);
    }
  };

  return (
    <ToggleButtonGroup
      value={i18n.language?.startsWith("zh") ? "zh" : "en"}
      exclusive
      onChange={handleLanguageChange}
      size="small"
      sx={{
        height: 32,
        "& .MuiToggleButton-root": {
          fontSize: "0.75rem",
          px: 1,
          py: 0.25,
          textTransform: "none",
          lineHeight: 1,
        },
      }}
    >
      {LANGUAGES.map((lang) => (
        <ToggleButton key={lang.code} value={lang.code}>
          {lang.label}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
};

export default LanguageSwitcher;
