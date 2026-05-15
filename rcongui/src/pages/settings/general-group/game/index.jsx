import React from "react";
import { Divider, Grid2 as Grid, Stack, Typography } from "@mui/material";
import { useLoaderData } from "react-router-dom";
import { DynamicWeatherSettings, SliderTimer } from "../components";
import { cmd } from "@/utils/fetchUtils";
import SelfImprovementIcon from "@mui/icons-material/SelfImprovement";
import TimerIcon from "@mui/icons-material/Timer";
import CloudIcon from "@mui/icons-material/Cloud";
import { useTranslation } from "react-i18next";

function GameTimersSettings() {
  const loaderData = useLoaderData();
  const { t } = useTranslation("settings");

  return (
    <Stack gap={2}>
      <Divider>{t("general.dynamicWeather")}</Divider>
      <Grid container spacing={1}>
        <DynamicWeatherSettings
          options={loaderData.maps}
          settingKey={`map_name`}
          title={t("general.dynamicWeatherToggle")}
          subheader={t("general.dynamicWeatherDesc")}
          icon={CloudIcon}
          mutationFn={cmd.SET_DYNAMIC_WEATHER_ENABLED}
        />
      </Grid>
      <Divider>{t("general.matchTimers")}</Divider>
      <Grid container spacing={1}>
        {Object.keys(loaderData.timers.match).map((gameMode) => (
          <SliderTimer
            key={`match_${gameMode}_timer`}
            settingKey={`match_${gameMode}_timer`}
            gameMode={gameMode}
            title={t("general.matchTimer", { mode: gameMode[0].toUpperCase() + gameMode.slice(1) })}
            subheader={gameMode === "offensive" ? t("general.offensiveTimerDesc") : t("general.defaultTimerDesc")}
            icon={TimerIcon}
            setTimer={cmd.SET_MATCH_TIMER}
            removeTimer={cmd.REMOVE_MATCH_TIMER}
            initialData={loaderData.timers.match[gameMode].default}
          />
        ))}
      </Grid>
      <Divider>{t("general.warmUpTimers")}</Divider>
      <Grid container spacing={1}>
        {Object.keys(loaderData.timers.warmup).map((gameMode) => (
          <SliderTimer
            key={`warmup_${gameMode}_timer`}
            settingKey={`warmup_${gameMode}_timer`}
            gameMode={gameMode}
            title={t("general.warmUpTimer", { mode: gameMode[0].toUpperCase() + gameMode.slice(1) })}
            subheader={t("general.warmUpTimerDesc")}
            icon={SelfImprovementIcon}
            setTimer={cmd.SET_WARMUP_TIMER}
            removeTimer={cmd.REMOVE_WARMUP_TIMER}
            initialData={loaderData.timers.warmup[gameMode].default}
          />
        ))}
      </Grid>
      <Typography variant="body2" color="text.secondary" component="div">
        <em>{t("general.timerExample")}</em>
      </Typography>
      <Typography variant="body2" color="text.secondary" component="div">
        <em>{t("general.timerApplyNote")}</em>
      </Typography>
      <Typography variant="body2" color="text.secondary" component="div">
        <em>{t("general.timerRemoveNote")}</em>
      </Typography>
    </Stack>
  );
}

export default GameTimersSettings;
