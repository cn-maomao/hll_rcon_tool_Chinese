import { NavLinkTab } from "@/components/shared/NavLinkTab";
import { Alert, Box, Tabs } from "@mui/material";
import { useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";

function SettingsPage() {
  const [showAlert, setShowAlert] = useState(true);
  const { t } = useTranslation("settings");
  // Get active tab
  const location = useLocation();
  const tabs = [
    { label: t("general.tabGeneral"), href: "/settings/general" },
    { label: t("general.tabGame"), href: "/settings/game" },
    { label: t("general.tabServerName"), href: "/settings/server-name" },
    { label: t("general.tabAdminCam"), href: "/settings/admin-cam-notifications" },
    { label: t("general.tabCrcon"), href: "/settings/crcon" },
  ];
  const activeTab = tabs.findIndex(({ href }) =>
    location.pathname.endsWith(href)
  );

  return (
    <>
      <Tabs
        value={activeTab}
        variant="scrollable"
        scrollButtons="auto"
        allowScrollButtonsMobile
      >
        {tabs.map(({ href, label }) => (
          <NavLinkTab key={href} label={label} to={href} />
        ))}
      </Tabs>
      <Box sx={{ mt: 1 }}>
        {showAlert && (
          <Alert
            severity="info"
            onClose={() => setShowAlert(false)}
            sx={{ mb: 4 }}
          >
            {t("general.settingsAlert")}
          </Alert>
        )}
        <Outlet />
      </Box>
    </>
  );
}

export default SettingsPage;
