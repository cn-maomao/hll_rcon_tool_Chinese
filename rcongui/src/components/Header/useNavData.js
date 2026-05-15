import { useTranslation } from "react-i18next";
import HomeIcon from "@mui/icons-material/Home";
import SportsEsportsIcon from "@mui/icons-material/SportsEsports";
import BoltIcon from "@mui/icons-material/Bolt";
import GroupsIcon from "@mui/icons-material/Groups";
import PeopleIcon from "@mui/icons-material/PeopleAlt";
import TextSnippetIcon from "@mui/icons-material/TextSnippet";
import SimCardAlertIcon from "@mui/icons-material/SimCardAlert";
import SmartToyIcon from "@mui/icons-material/SmartToy";
import WebhookIcon from "@mui/icons-material/Webhook";
import SettingsIcon from "@mui/icons-material/Settings";
import DnsIcon from "@mui/icons-material/Dns";
import PersonOffIcon from "@mui/icons-material/PersonOff";
import NoTransferIcon from "@mui/icons-material/NoTransfer";
import SpaIcon from "@mui/icons-material/Spa";
import RemoveRedEyeIcon from "@mui/icons-material/RemoveRedEye";
import RestaurantIcon from "@mui/icons-material/Restaurant";
import ChatIcon from "@mui/icons-material/Chat";
import VideocamIcon from "@mui/icons-material/Videocam";
import PrivacyTipIcon from "@mui/icons-material/PrivacyTip";
import RateReviewIcon from "@mui/icons-material/RateReview";
import TimerOffIcon from "@mui/icons-material/TimerOff";
import DriveFileRenameOutlineIcon from "@mui/icons-material/DriveFileRenameOutline";
import SportsMartialArtsIcon from "@mui/icons-material/SportsMartialArts";
import CableIcon from "@mui/icons-material/Cable";
import ScoreboardIcon from "@mui/icons-material/Scoreboard";
import GavelIcon from "@mui/icons-material/Gavel";
import BrowseGalleryIcon from "@mui/icons-material/BrowseGallery";
import HourglassBottomIcon from "@mui/icons-material/HourglassBottom";
import MiscellaneousServicesIcon from "@mui/icons-material/MiscellaneousServices";
import NoStrollerIcon from "@mui/icons-material/NoStroller";
import MapIcon from "@mui/icons-material/Map";
import AccountBalanceIcon from "@mui/icons-material/AccountBalance";
import FolderIcon from "@mui/icons-material/Folder";
import ViewCarouselIcon from "@mui/icons-material/ViewCarousel";
import AnalyticsIcon from "@mui/icons-material/Analytics";
import StreamIcon from "@mui/icons-material/Stream";
import ThreeSixtyIcon from "@mui/icons-material/ThreeSixty";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import HowToVoteIcon from "@mui/icons-material/HowToVote";
import AdsClickIcon from "@mui/icons-material/AdsClick";
import ElectricalServicesIcon from "@mui/icons-material/ElectricalServices";
import SettingsSuggestIcon from "@mui/icons-material/SettingsSuggest";
import GradeIcon from "@mui/icons-material/Grade";
import AdminPanelSettingsIcon from "@mui/icons-material/AdminPanelSettings";
import DraftsIcon from "@mui/icons-material/Drafts";
import SpellcheckIcon from "@mui/icons-material/Spellcheck";
import DvrIcon from "@mui/icons-material/Dvr";
import OndemandVideoIcon from "@mui/icons-material/OndemandVideo";
import MilitaryTechIcon from "@mui/icons-material/MilitaryTech";
import SearchIcon from "@mui/icons-material/Search";
import ApiIcon from "@mui/icons-material/Api";
import TerminalIcon from "@mui/icons-material/Terminal";

/**
 * Hook that returns translated navigation menus.
 * Replaces the static `navMenus` export from nav-data.js
 */
export const useNavMenus = () => {
  const { t } = useTranslation("common");

  return [
    {
      links: [
        {
          name: t("nav.home"),
          to: "/",
          icon: <HomeIcon />,
        },
      ],
    },
    {
      name: t("nav.views"),
      icon: <ViewCarouselIcon />,
      links: [
        { name: t("nav.live"), to: "/views/live", icon: <BoltIcon /> },
        { name: t("nav.team"), to: "/views/team", icon: <GroupsIcon /> },
      ],
    },
    {
      name: t("nav.maps"),
      icon: <MapIcon />,
      links: [
        { name: t("nav.change"), to: "/settings/maps/change", icon: <RestartAltIcon /> },
        { name: t("nav.rotation"), to: "/settings/maps/rotation", icon: <ThreeSixtyIcon /> },
        { name: t("nav.objectives"), to: "/settings/maps/objectives", icon: <AdsClickIcon /> },
        { name: t("nav.votemap"), to: "/settings/maps/votemap", icon: <HowToVoteIcon /> },
      ],
    },
    {
      name: t("nav.records"),
      icon: <FolderIcon />,
      links: [
        { name: t("nav.players"), to: "/records/players", icon: <PeopleIcon /> },
        { name: t("nav.blacklist"), to: "/records/blacklists", icon: <AccountBalanceIcon /> },
        { name: t("nav.gameLogs"), to: "/records/game-logs", icon: <TextSnippetIcon /> },
        { name: t("nav.auditLogs"), to: "/records/audit-logs", icon: <TextSnippetIcon /> },
      ],
    },
    {
      name: t("nav.console"),
      icon: <TerminalIcon />,
      links: [
        { name: t("nav.nativeConsole"), to: "/console", icon: <TerminalIcon /> },
      ],
    },
    {
      name: t("nav.settings"),
      icon: <SettingsIcon />,
      links: [
        { name: t("nav.general"), to: "/settings/general", icon: <SettingsIcon /> },
        { name: t("nav.services"), to: "/settings/services", icon: <ElectricalServicesIcon /> },
        { name: t("nav.welcomeMessage"), to: "/settings/welcome-message", icon: <DvrIcon /> },
        { name: t("nav.broadcastMessage"), to: "/settings/broadcast-message", icon: <OndemandVideoIcon /> },
        { name: t("nav.consoleAdmins"), to: "/settings/console-admins", icon: <AdminPanelSettingsIcon /> },
        { name: t("nav.vips"), to: "/settings/vip", icon: <GradeIcon /> },
        { name: t("nav.templates"), to: "/settings/templates/message", icon: <DraftsIcon /> },
        { name: t("nav.profanityFilter"), to: "/settings/profanity-filter", icon: <SpellcheckIcon /> },
        { name: t("nav.autosettings"), to: "/settings/autosettings", icon: <SettingsSuggestIcon /> },
        { name: t("nav.externalApi"), to: "/settings/external-api", icon: <ApiIcon /> },
      ],
    },
    {
      name: t("nav.webhooks"),
      icon: <WebhookIcon />,
      links: [
        { name: t("nav.audit"), to: "/settings/webhooks/audit", icon: <SimCardAlertIcon /> },
        { name: t("nav.adminPing"), to: "/settings/webhooks/admin-ping", icon: <PrivacyTipIcon /> },
        { name: t("nav.watchlist"), to: "/settings/webhooks/watchlist", icon: <RemoveRedEyeIcon /> },
        { name: t("nav.camera"), to: "/settings/webhooks/camera", icon: <VideocamIcon /> },
        { name: t("nav.chat"), to: "/settings/webhooks/chat", icon: <ChatIcon /> },
        { name: t("nav.killTk"), to: "/settings/webhooks/kills", icon: <RestaurantIcon /> },
        { name: t("nav.logLine"), to: "/settings/webhooks/log-line", icon: <TextSnippetIcon /> },
      ],
    },
    {
      name: t("nav.automods"),
      icon: <SmartToyIcon />,
      links: [
        { name: t("nav.level"), to: "/settings/automods/level", icon: <NoStrollerIcon /> },
        { name: t("nav.noLeader"), to: "/settings/automods/no-leader", icon: <PersonOffIcon /> },
        { name: t("nav.seeding"), to: "/settings/automods/seeding", icon: <SpaIcon /> },
        { name: t("nav.noSoloTank"), to: "/settings/automods/no-solo-tank", icon: <NoTransferIcon /> },
        { name: t("nav.vacGameBans"), to: "/settings/others/vac-bans", icon: <AccountBalanceIcon /> },
        { name: t("nav.tkBanOnConnect"), to: "/settings/others/tk-bans", icon: <GavelIcon /> },
        { name: t("nav.nameKicks"), to: "/settings/others/name-kicks", icon: <SportsMartialArtsIcon /> },
      ],
    },
    {
      name: t("nav.others"),
      icon: <MiscellaneousServicesIcon />,
      links: [
        { name: t("nav.seederVipReward"), to: "/settings/others/seed-vip", icon: <MilitaryTechIcon /> },
        { name: t("nav.rconGameServerConnection"), to: "/settings/others/game-server", icon: <CableIcon /> },
        { name: t("nav.crconSettings"), to: "/settings/others/crcon", icon: <DnsIcon /> },
        { name: t("nav.chatCommands"), to: "/settings/others/chat-commands", icon: <RateReviewIcon /> },
        { name: t("nav.rconChatCommands"), to: "/settings/others/rcon-chat-commands", icon: <RateReviewIcon /> },
        { name: t("nav.scoreboard"), to: "/settings/others/scoreboard", icon: <ScoreboardIcon /> },
        { name: t("nav.steamApi"), to: "/settings/others/steam", icon: <RemoveRedEyeIcon /> },
        { name: t("nav.expiredVip"), to: "/settings/others/expired-vip", icon: <TimerOffIcon /> },
        { name: t("nav.gtxServerNameChange"), to: "/settings/others/gtx-server", icon: <DriveFileRenameOutlineIcon /> },
        { name: t("nav.logStream"), to: "/settings/others/log-stream", icon: <StreamIcon /> },
        { name: t("nav.watchKillRate"), to: "/settings/others/watch-kill-rate", icon: <SearchIcon /> },
      ],
    },
    {
      name: t("nav.stats"),
      icon: <AnalyticsIcon />,
      links: [
        { name: t("nav.liveSessions"), to: "stats/live-sessions", icon: <BrowseGalleryIcon /> },
        { name: t("nav.liveGame"), to: "stats/live-game", icon: <SportsEsportsIcon /> },
        { name: t("nav.games"), to: "stats/games", icon: <HourglassBottomIcon /> },
      ],
    },
  ];
};
