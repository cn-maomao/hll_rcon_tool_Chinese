import React from "react";
import { Grid2 as Grid } from "@mui/material";
import BalanceIcon from "@mui/icons-material/Balance";
import GavelIcon from "@mui/icons-material/Gavel";
import TimerIcon from "@mui/icons-material/Timer";
import NetworkPingIcon from "@mui/icons-material/NetworkPing";
import QueueIcon from "@mui/icons-material/Queue";
import StarIcon from "@mui/icons-material/Star";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import HowToVoteIcon from "@mui/icons-material/HowToVote";
import RuleIcon from "@mui/icons-material/Rule";
import { cmd } from "@/utils/fetchUtils";
import { useLoaderData } from "react-router-dom";
import {
  AutoVotekickSetting,
  GENERAL_KEY,
  SliderSetting,
  ThresholdsSetting,
  ToggleSetting,
} from "../components";
import { useTranslation } from "react-i18next";

function GeneralSettings() {
  const loaderData = useLoaderData();
  const { t } = useTranslation("settings");

  return (
    <Grid container spacing={1}>
      <SliderSetting
        settingKey={GENERAL_KEY.team_switch_cooldown}
        payloadKey={"minutes"}
        title={t("general.teamSwitchCooldown")}
        subheader={t("general.teamSwitchCooldownDesc")}
        icon={TimerIcon}
        queryKey={{ queryIdentifier: "get_server_settings" }}
        mutationFn={cmd.SET_TEAM_SWITCH_COOLDOWN}
        initialData={loaderData.settings}
      />

      <SliderSetting
        settingKey={GENERAL_KEY.max_ping_autokick}
        payloadKey={"max_ms"}
        title={t("general.maxPingAutokick")}
        subheader={t("general.maxPingAutokickDesc")}
        icon={NetworkPingIcon}
        queryKey={{ queryIdentifier: "get_server_settings" }}
        mutationFn={cmd.SET_MAX_PING_AUTOKICK}
        initialData={loaderData.settings}
      />

      <SliderSetting
        settingKey={GENERAL_KEY.queue_length}
        payloadKey={"value"}
        title={t("general.queueLength")}
        subheader={t("general.queueLengthDesc")}
        icon={QueueIcon}
        queryKey={{ queryIdentifier: "get_server_settings" }}
        mutationFn={cmd.SET_QUEUE_LENGTH}
        initialData={loaderData.settings}
      />

      <SliderSetting
        settingKey={GENERAL_KEY.vip_slots_num}
        payloadKey={"value"}
        title={t("general.vipSlots")}
        subheader={t("general.vipSlotsDesc")}
        icon={StarIcon}
        queryKey={{ queryIdentifier: "get_server_settings" }}
        mutationFn={cmd.SET_VIP_SLOTS_NUM}
        initialData={loaderData.settings}
      />

      <ToggleSetting
        settingKey={GENERAL_KEY.autobalance_enabled}
        payloadKey={"value"}
        title={t("general.autobalance")}
        subheader={t("general.autobalanceDesc")}
        icon={BalanceIcon}
        queryKey={{ queryIdentifier: "get_server_settings" }}
        mutationFn={cmd.SET_AUTOBALANCE_ENABLED}
        initialData={loaderData.settings}
      />

      <SliderSetting
        settingKey={GENERAL_KEY.autobalance_threshold}
        payloadKey={"max_diff"}
        title={t("general.autobalanceThreshold")}
        subheader={t("general.autobalanceThresholdDesc")}
        icon={BalanceIcon}
        queryKey={{ queryIdentifier: "get_server_settings" }}
        mutationFn={cmd.SET_AUTOBALANCE_THRESHOLD}
        initialData={loaderData.settings}
      />

      <SliderSetting
        settingKey={GENERAL_KEY.idle_autokick_time}
        payloadKey={"minutes"}
        title={t("general.idleAutokickTime")}
        subheader={t("general.idleAutokickTimeDesc")}
        icon={AccessTimeIcon}
        queryKey={{ queryIdentifier: "get_server_settings" }}
        mutationFn={cmd.SET_IDLE_AUTOKICK_TIME}
        initialData={loaderData.settings}
      />

      <ToggleSetting
        settingKey={GENERAL_KEY.votekick_enabled}
        payloadKey={"value"}
        title={t("general.votekick")}
        subheader={t("general.votekickDesc")}
        icon={HowToVoteIcon}
        queryKey={{ queryIdentifier: "get_server_settings" }}
        mutationFn={cmd.SET_VOTEKICK_ENABLED}
        initialData={loaderData.settings}
      />

      <ThresholdsSetting
        settingKey={GENERAL_KEY.votekick_thresholds}
        payloadKey={"threshold_pairs"}
        title={t("general.votekickThresholds")}
        subheader={t("general.votekickThresholdsDesc")}
        icon={RuleIcon}
        queryKey={{ queryIdentifier: "get_server_settings" }}
        mutationFn={cmd.SET_VOTEKICK_THRESHOLDS}
        initialData={loaderData.settings}
      />

      <AutoVotekickSetting
        title={t("general.autoVotekickSettings")}
        subheader={t("general.autoVotekickSettingsDesc")}
        icon={GavelIcon}
        queryKey={{ queryIdentifier: "get_votekick_autotoggle_config" }}
        mutationFn={cmd.SET_VOTEKICK_AUTOTOGGLE_CONFIG}
        initialData={loaderData.autokickSettings}
      />
    </Grid>
  );
}

export default GeneralSettings;
