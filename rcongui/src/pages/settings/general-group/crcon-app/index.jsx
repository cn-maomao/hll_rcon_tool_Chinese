import React from "react";
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardHeader,
  Divider,
  Grid2 as Grid,
  Stack,
  Typography,
  Select,
  MenuItem,
  FormControl,
} from "@mui/material";
import {
  Cached as CacheIcon,
  Link as LinkIcon,
  QrCode2 as QqIcon,
  Language as LanguageIcon,
} from "@mui/icons-material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { cmd } from "@/utils/fetchUtils";
import { toast } from "react-toastify";
import Padlock from "@/components/shared/Padlock";
import { useTranslation } from "react-i18next";

const SUPPORTED_LANGUAGES = [
  { code: "en", label: "English", native: "English" },
  { code: "zh", label: "中文", native: "中文" },
];

function SocialLoginSettings() {
  const { t } = useTranslation(["settings", "common"]);
  const queryClient = useQueryClient();
  const [enabled, setEnabled] = React.useState(false);
  const { data: crconSettings } = useQuery({
    queryKey: [{ queryIdentifier: "get_rcon_server_settings_config" }],
    queryFn: () => cmd.GET_RCON_SERVER_SETTINGS_CONFIG(),
  });
  const { data: loginOptions } = useQuery({
    queryKey: [{ queryIdentifier: "get_login_options" }],
    queryFn: () => cmd.GET_LOGIN_OPTIONS({ throwRouteError: false }),
  });

  React.useEffect(() => {
    setEnabled(Boolean(crconSettings?.social_auth?.enabled));
  }, [crconSettings?.social_auth?.enabled]);

  const socialAuth = crconSettings?.social_auth ?? {};
  const [appId, setAppId] = React.useState(socialAuth?.app_id || "");
  const [appKey, setAppKey] = React.useState(socialAuth?.app_key || "");
  const [credentialsSeverity, setCredentialsSeverity] = React.useState("success");
  const [credentialsMessage, setCredentialsMessage] = React.useState(
    t("settings:general.qqLoginCredentialsConfigured")
  );
  const [runtimeEnabled, setRuntimeEnabled] = React.useState(false);

  React.useEffect(() => {
    setRuntimeEnabled(Boolean(loginOptions?.social?.qq?.enabled));
  }, [loginOptions?.social?.qq?.enabled]);

  React.useEffect(() => {
    if (enabled) {
      if (!appId || !appKey) {
        setCredentialsSeverity("warning");
        setCredentialsMessage(t("settings:general.qqLoginCredentialsMissing"));
      } else {
        setCredentialsSeverity("success");
        setCredentialsMessage(t("settings:general.qqLoginCredentialsConfigured"));
      }
    } else {
      setCredentialsSeverity("info");
      setCredentialsMessage(t("settings:general.qqLoginDisabled"));
    }
  }, [enabled, appId, appKey, t]);

  const socialLoginMutation = useMutation({
    mutationFn: (payload) =>
      cmd.SET_RCON_SERVER_SETTINGS_CONFIG({
        payload,
        throwRouteError: false,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [{ queryIdentifier: "get_rcon_server_settings_config" }],
      });
      queryClient.invalidateQueries({
        queryKey: [{ queryIdentifier: "get_login_options" }],
      });
      toast.success(
        t("settings:components.updatedSuccess", {
          title: t("settings:general.qqLoginTitle"),
        })
      );
    },
    onError: (error) => {
      toast.error(
        t("settings:components.updateFailed", {
          title: t("settings:general.qqLoginTitle"),
          error: error.message,
        })
      );
    },
  });

  const handleSave = () => {
    const payload = {
      ...crconSettings,
      social_auth: {
        enabled,
        app_id: appId,
        app_key: appKey,
      },
    };
    socialLoginMutation.mutate(payload);
  };

  return (
    <Grid size={{ xs: 12, md: 6 }}>
      <Card elevation={2}>
        <CardHeader
          avatar={<QqIcon color="primary" />}
          title={t("settings:general.qqLoginTitle")}
          action={
            <Button
              variant="contained"
              size="small"
              onClick={handleSave}
              disabled={!crconSettings || socialLoginMutation.isPending}
            >
              {socialLoginMutation.isPending
                ? t("settings:components.saving")
                : t("settings:components.save")}
            </Button>
          }
        />
        <Divider flexItem sx={{ mt: 1, mb: 2 }} />
        <CardContent>
          <Stack spacing={2}>
            <Padlock
              label={enabled
                ? t("settings:general.qqLoginEnabled")
                : t("settings:general.qqLoginDisabled")}
              checked={enabled}
              handleChange={setEnabled}
            />
            <Alert severity={credentialsSeverity}>{credentialsMessage}</Alert>
            <Typography variant="body2" color="text.secondary">
              {t("settings:general.qqLoginRuntimeStatus")}{" "}
              {runtimeEnabled
                ? t("common:status.enabled")
                : t("common:status.disabled")}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {t("settings:general.qqLoginConfigHint")}
            </Typography>
          </Stack>
        </CardContent>
      </Card>
    </Grid>
  );
}

function GlobalLanguageSettings() {
  const { t, i18n } = useTranslation(["settings", "common"]);
  const queryClient = useQueryClient();
  const { data: crconSettings } = useQuery({
    queryKey: [{ queryIdentifier: "get_rcon_server_settings_config" }],
    queryFn: () => cmd.GET_RCON_SERVER_SETTINGS_CONFIG(),
  });

  const [selectedLanguage, setSelectedLanguage] = React.useState("en");

  React.useEffect(() => {
    if (crconSettings?.global_language) {
      setSelectedLanguage(crconSettings.global_language);
    }
  }, [crconSettings?.global_language]);

  const languageMutation = useMutation({
    mutationFn: (language) =>
      cmd.SET_RCON_SERVER_SETTINGS_CONFIG({
        payload: {
          ...crconSettings,
          global_language: language,
        },
        throwRouteError: false,
      }),
    onSuccess: (_, language) => {
      queryClient.invalidateQueries({
        queryKey: [{ queryIdentifier: "get_rcon_server_settings_config" }],
      });
      const normalizedLanguage = SUPPORTED_LANGUAGES.some(
        (item) => item.code === language
      )
        ? language
        : "en";
      i18n.changeLanguage(normalizedLanguage);
      localStorage.setItem("crcon.language", normalizedLanguage);
      toast.success(t("settings:general.languageUpdated"));
    },
    onError: (error) => {
      toast.error(
        t("settings:general.languageUpdateFailed", { error: error.message })
      );
    },
  });

  const handleLanguageChange = (event) => {
    const newLanguage = event.target.value;
    setSelectedLanguage(newLanguage);
    languageMutation.mutate(newLanguage);
  };

  return (
    <Grid size={{ xs: 12, md: 6 }}>
      <Card elevation={2}>
        <CardHeader
          avatar={<LanguageIcon color="primary" />}
          title={t("settings:general.globalLanguageTitle")}
          subheader={t("settings:general.globalLanguageDesc")}
          action={
            <Button
              variant="contained"
              size="small"
              onClick={() => languageMutation.mutate(selectedLanguage)}
              disabled={!crconSettings || languageMutation.isPending}
            >
              {languageMutation.isPending
                ? t("settings:components.saving")
                : t("settings:components.save")}
            </Button>
          }
        />
        <Divider flexItem sx={{ mt: 1, mb: 2 }} />
        <CardContent>
          <Stack spacing={2}>
            <Typography variant="body2" color="text.secondary">
              {t("settings:general.globalLanguageHelp")}
            </Typography>
            <FormControl fullWidth>
              <Select
                value={selectedLanguage}
                onChange={handleLanguageChange}
                displayEmpty
                disabled={!crconSettings || languageMutation.isPending}
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <MenuItem key={lang.code} value={lang.code}>
                    {lang.label} - {lang.native}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <Alert severity="info">
              {t("settings:general.globalLanguageNote")}
            </Alert>
          </Stack>
        </CardContent>
      </Card>
    </Grid>
  );
}

function CrconAppSettings() {
  const { t } = useTranslation(["settings"]);
  // Flush Cache Mutation
  const flushCacheMutation = useMutation({
    mutationFn: () => cmd.CLEAR_APPLICATION_CACHE({ throwRouteError: false }),
    onSuccess: () => {
      toast.success("Cache flushed successfully!");
    },
    onError: (error) => {
      toast.error(`Failed to flush cache: ${error.message}`);
    },
  });

  // Reconnect Gameserver Mutation
  const reconnectMutation = useMutation({
    mutationFn: () => cmd.RECONNECT_GAME_SERVER({ throwRouteError: false }),
    onSuccess: () => {
      toast.success("Reconnected to gameserver successfully!");
    },
    onError: (error) => {
      toast.error(`Failed to reconnect to gameserver: ${error.message}`);
    },
  });

  const handleFlushCache = () => {
    flushCacheMutation.mutate();
  };

  const handleReconnect = () => {
    reconnectMutation.mutate();
  };

  return (
    <Grid container spacing={3}>
      <SocialLoginSettings />
      <GlobalLanguageSettings />
      {/* Flush Cache Card */}
      <Grid size={{ xs: 12, md: 6 }}>
        <Card elevation={2}>
          <CardHeader
            avatar={<CacheIcon color="primary" />}
            title={t("general.cacheManagement")}
            subheader={t("general.cacheManagementDesc")}
          />
          <Divider flexItem sx={{ mt: 1, mb: 2 }} />
          <CardContent>
            <Stack spacing={2}>
              <Typography variant="body2" color="text.secondary">
                {t("general.cacheManagementHelp")}
              </Typography>
              <Alert severity="warning">
                {t("general.cacheManagementWarning")}
              </Alert>
              <Button
                variant="contained"
                color="warning"
                onClick={handleFlushCache}
                disabled={flushCacheMutation.isPending}
                startIcon={<CacheIcon />}
              >
                {flushCacheMutation.isPending
                  ? t("general.cacheManagementLoading")
                  : t("general.cacheManagementAction")}
              </Button>
            </Stack>
          </CardContent>
        </Card>
      </Grid>

      {/* Reconnect Gameserver Card */}
      <Grid size={{ xs: 12, md: 6 }}>
        <Card elevation={2}>
          <CardHeader
            avatar={<LinkIcon color="primary" />}
            title={t("general.gameserverConnection")}
            subheader={t("general.gameserverConnectionDesc")}
          />
          <Divider flexItem sx={{ mt: 1, mb: 2 }} />
          <CardContent>
            <Stack spacing={2}>
              <Typography variant="body2" color="text.secondary">
                {t("general.gameserverConnectionHelp")}
              </Typography>
              <Button
                variant="contained"
                color="primary"
                onClick={handleReconnect}
                disabled={reconnectMutation.isPending}
                startIcon={<LinkIcon />}
              >
                {reconnectMutation.isPending
                  ? t("general.gameserverConnectionLoading")
                  : t("general.gameserverConnectionAction")}
              </Button>
            </Stack>
          </CardContent>
        </Card>
      </Grid>
    </Grid>
  );
}

export default CrconAppSettings;
