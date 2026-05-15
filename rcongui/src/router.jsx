import { createBrowserRouter, Link } from "react-router-dom";
import { lazy, Suspense } from "react";
import { CircularProgress, Box } from "@mui/material";

// Root layout must be eagerly loaded
import Root from "./pages/root"
import { loader as rootLoader } from "./pages/root"
import { action as rootAction } from "./pages/root"

// Lazy-loaded page components for code splitting
const Dashboard = lazy(() => import("./pages/dashboard"));
const LiveView = lazy(() => import("./pages/views/live"));
const TeamView = lazy(() => import("./pages/views/team"));
const PlayerRecords = lazy(() => import("./pages/records/players"));
const Blacklists = lazy(() => import("./pages/records/blacklists/manage"));
const BlacklistRecords = lazy(() => import("./pages/records/blacklists"));
const GameLogsRecords = lazy(() => import("./pages/records/game-logs"));
const AuditLogsRecords = lazy(() => import("./pages/records/audit-logs"));
const LiveSessionStats = lazy(() => import("./pages/stats/live-sessions"));
const GamesLayout = lazy(() => import("./pages/stats/games/layout"));
const LiveGamePage = lazy(() => import("./pages/stats/live-game"));
const GamesPage = lazy(() => import("./pages/stats/games"));
const GameDetailsPage = lazy(() => import("./pages/stats/games/[gameId]"));
const Login = lazy(() => import("./pages/login"));
const SettingsPage = lazy(() => import("./pages/settings/general-group"));
const GeneralSettingsPage = lazy(() => import("./pages/settings/general-group/general"));
const AdminCamSettingsPage = lazy(() => import("./pages/settings/general-group/admin-cam-notifications"));
const ServerNameSettingsPage = lazy(() => import("./pages/settings/general-group/server-name"));
const CrconAppSettingsPage = lazy(() => import("./pages/settings/general-group/crcon-app"));
const GameSettingsPage = lazy(() => import("./pages/settings/general-group/game"));
const MapsManager = lazy(() => import("./pages/settings/maps"));
const MapList = lazy(() => import("./pages/settings/maps/list"));
const MapRotation = lazy(() => import("./pages/settings/maps/rotation"));
const MapRotationBuilder = lazy(() => import("./pages/settings/maps/rotation/builder"));
const MapRotationSettings = lazy(() => import("./pages/settings/maps/rotation/settings"));
const Votemap = lazy(() => import("./pages/settings/maps/votemap"));
const VotemapStatus = lazy(() => import("./pages/settings/maps/votemap/status"));
const VotemapBuilder = lazy(() => import("./pages/settings/maps/votemap/builder"));
const VotemapSettings = lazy(() => import("./pages/settings/maps/votemap/settings"));
const MapObjectives = lazy(() => import("./pages/settings/maps/objectives"));
const ConfigDetail = lazy(() => import("./pages/settings/[configs]/detail"));
const PlayerProfile = lazy(() => import("./pages/records/players/[playerId]"));
const PlayerProfileDetail = lazy(() => import("./pages/records/players/[playerId]/[detail]"));
const PlayerLogs = lazy(() => import("./pages/records/players/[playerId]/[detail]/logs"));
const ServicesSettings = lazy(() => import("./pages/settings/services"));
const TemplatesSettings = lazy(() => import("./pages/settings/templates"));
const TemplatesDetail = lazy(() => import("./pages/settings/templates/detail"));
const AutoSettings = lazy(() => import("./pages/settings/autosettings"));
const WelcomeMessageSettings = lazy(() => import("./pages/settings/welcome-message"));
const BroadcastMessageSettings = lazy(() => import("./pages/settings/broadcast-message"));
const ProfanityFilterSettings = lazy(() => import("./pages/settings/profanity-filter"));
const ConsoleAdminSettings = lazy(() => import("./pages/settings/console-admins"));
const VipSettings = lazy(() => import("./pages/settings/vip"));
const ExternalApiSettings = lazy(() => import("./pages/settings/external-api"));
const NativeConsole = lazy(() => import("./pages/native_console"));

// Loaders and actions must be eagerly imported (they run before render)
import { loader as liveViewLoader } from "./pages/views/live"
import { loader as playerRecordsLoader } from "./pages/records/players"
import { loader as gameLogsLoader } from "./pages/records/game-logs"
import { loader as auditLogsLoader } from "./pages/records/audit-logs"
import { loader as liveGameLoader } from "./pages/stats/live-game";
import { loader as gamesLoader } from "./pages/stats/games";
import { loader as loginLoader } from "./pages/login"
import { action as loginAction } from "./pages/login"
import { loader as generalSettingsLoader } from "./pages/settings/general-group/general/loader"
import { loader as adminCamSettingsLoader } from "./pages/settings/general-group/admin-cam-notifications/loader"
import { loader as serverNameSettingsLoader } from "./pages/settings/general-group/server-name/loader"
import { loader as gameSettingsLoader } from "./pages/settings/general-group/game/loader"
import { loader as mapsManagerLoader } from "./pages/settings/maps/loader"
import { loader as mapRotationBuilderLoader } from "./pages/settings/maps/rotation/builder/loader"
import { loader as mapRotationSettingsLoader } from "./pages/settings/maps/rotation/settings/loader"
import { loader as votemapStatusLoader } from "./pages/settings/maps/votemap/status/loader"
import { loader as votemapBuilderLoader } from "./pages/settings/maps/votemap/builder/loader"
import { loader as votemapSettingsLoader } from "./pages/settings/maps/votemap/settings/loader"
import { loader as mapObjectivesLoader } from "./pages/settings/maps/objectives/loader"
import MapObjectivesError from "./pages/settings/maps/objectives/error";
import { loader as configLoader } from "./pages/settings/[configs]/detail"
import { action as configAction } from "./pages/settings/[configs]/detail"
import { loader as playerProfileLoader } from "./pages/records/players/[playerId]/router"
import { action as playerProfileAction } from "./pages/records/players/[playerId]/router"
import { loader as playerLogsLoader } from "./pages/records/players/[playerId]/[detail]/logs"
import { loader as servicesLoader } from "./pages/settings/services"
import { action as servicesAction } from "./pages/settings/services"
import { loader as templatesLoader } from "./pages/settings/templates/detail"
import { action as templatesAction } from "./pages/settings/templates/detail"
import { loader as autosettingsLoader } from "./pages/settings/autosettings"
import { action as autosettingsAction } from "./pages/settings/autosettings"
import { loader as welcomeMessageLoader } from "./pages/settings/welcome-message"
import { action as welcomeMessageAction } from "./pages/settings/welcome-message"
import { loader as broadcastMessageLoader } from "./pages/settings/broadcast-message"
import { action as broadcastMessageAction } from "./pages/settings/broadcast-message"
import { loader as profanityFilterLoader } from "./pages/settings/profanity-filter"
import { action as profanityFilterAction } from "./pages/settings/profanity-filter"
import { loader as consoleAdminSettingsLoader } from "./pages/settings/console-admins"
import { action as consoleAdminSettingsAction } from "./pages/settings/console-admins"
import { loader as vipLoader } from "./pages/settings/vip"

import { AuthProvider } from "@/hooks/useAuth";
import { GlobalState } from "./stores/global-state";
import RouteError from "@/components/shared/RouteError";
import i18n from "@/i18n";

// Suspense fallback for lazy-loaded routes
const LazyFallback = () => (
  <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 200 }}>
    <CircularProgress />
  </Box>
);

// Wrapper to add Suspense to lazy components
const withSuspense = (Component) => (
  <Suspense fallback={<LazyFallback />}>
    <Component />
  </Suspense>
);

const t = (key) => i18n.t(key);

const router = createBrowserRouter([
    {
        path: '/',
        element: (
            <AuthProvider>
                <GlobalState />
                <Root />
            </AuthProvider>
        ),
        errorElement: <RouteError />,
        action: rootAction,
        loader: rootLoader,
        children: [
            {
                path: '',
                index: true,
                element: <Dashboard />,
                errorElement: <RouteError />,
            },
            {
                path: 'views',
                errorElement: <RouteError />,
                handle: { crumb: () => <span>{t("common:nav.views")}</span> },
                children: [
                    {
                        path: 'live',
                        handle: { crumb: () => <Link to={'/views/live'}>{t("common:nav.live")}</Link> },
                        element: <LiveView />,
                        loader: liveViewLoader,
                        errorElement: <RouteError />,
                    },
                    {
                        path: 'team',
                        handle: { crumb: () => <Link to={'/views/team'}>{t("common:nav.team")}</Link> },
                        element: <TeamView />,
                        errorElement: <RouteError />,
                    }
                ]
            },
            {
                path: "records",
                errorElement: <RouteError />,
                handle: { crumb: () => <span>{t("common:nav.records")}</span> },
                children: [
                    {
                        path: 'players',
                        handle: { crumb: () => <Link to={'/records/players'}>{t("common:nav.players")}</Link> },
                        element: <PlayerRecords />,
                        errorElement: <RouteError />,
                        loader: playerRecordsLoader,
                    },
                    {
                        path: 'players/:playerId',
                        element: <PlayerProfile />,
                        loader: playerProfileLoader,
                        action: playerProfileAction,
                        handle: { crumb: (data) => [<Link to={'/records/players'}>{t("common:nav.players")}</Link>, <Link to={'/records/players/' + data?.profile?.player_id}>{data?.profile?.names[0]?.name ?? ''}</Link>] },
                        errorElement: <RouteError />,
                        children: [
                            {
                                path: ':detail',
                                element: <PlayerProfileDetail />,
                                errorElement: <RouteError />,
                            },
                            {
                                path: 'logs',
                                element: <PlayerLogs />,
                                errorElement: <RouteError />,
                                loader: playerLogsLoader,
                            }
                        ]
                    },
                    {
                        path: 'blacklists',
                        handle: { crumb: () => <Link to={'/records/blacklists'}>{t("common:nav.blacklist")}</Link> },
                        element: <BlacklistRecords />,
                        errorElement: <RouteError />,
                    },
                    {
                        path: 'blacklists/manage',
                        handle: { crumb: () => [<Link to={'/records/blacklists'}>{t("common:nav.blacklist")}</Link>, <span>{t("common:nav.manage")}</span>] },
                        element: <Blacklists />,
                        errorElement: <RouteError />,
                    },
                    {
                        path: 'game-logs',
                        handle: { crumb: () => <Link to={'/records/game-log'}>{t("common:nav.gameLogs")}</Link> },
                        element: <GameLogsRecords />,
                        errorElement: <RouteError />,
                        loader: gameLogsLoader,
                    },
                    {
                        path: 'audit-logs',
                        handle: { crumb: () => <Link to={'/records/audit-log'}>{t("common:nav.auditLogs")}</Link> },
                        element: <AuditLogsRecords />,
                        errorElement: <RouteError />,
                        loader: auditLogsLoader,
                    },
                ],
            },
                {
                    path: 'console',
                    handle: { crumb: () => <Link to={'/console'}>{t("common:nav.nativeConsole")}</Link> },
                    element: <NativeConsole />,
                    errorElement: <RouteError />,
                },
            {
                path: 'settings',
                errorElement: <RouteError />,
                element: <SettingsPage />,
                handle: { crumb: () => <span>{t("common:nav.settings")}</span> },
                children: [
                    {
                        path: 'general',
                        handle: { crumb: () => <span>{t("common:nav.general")}</span> },
                        element: <GeneralSettingsPage />,
                        loader: generalSettingsLoader,
                        errorElement: <RouteError />,
                    },
                    {
                        path: 'admin-cam-notifications',
                        handle: { crumb: () => <span>{t("common:nav.camera")}</span> },
                        element: <AdminCamSettingsPage />,
                        loader: adminCamSettingsLoader,
                        errorElement: <RouteError />,
                    },
                    {
                        path: 'server-name',
                        handle: { crumb: () => <span>{t("common:nav.gtxServerNameChange")}</span> },
                        element: <ServerNameSettingsPage />,
                        loader: serverNameSettingsLoader,
                        errorElement: <RouteError />,
                    },
                    {
                        path: 'game',
                        handle: { crumb: () => <span>{t("common:nav.game")}</span> },
                        element: <GameSettingsPage />,
                        loader: gameSettingsLoader,
                        errorElement: <RouteError />,
                    },
                    {
                        path: 'crcon',
                        handle: { crumb: () => <span>{t("common:nav.crconApp")}</span> },
                        element: <CrconAppSettingsPage />,
                        errorElement: <RouteError />,
                    },
                ]
            },
            {
                path: 'settings/services',
                handle: { crumb: () => <span>{t("common:nav.services")}</span> },
                element: <ServicesSettings />,
                loader: servicesLoader,
                action: servicesAction,
                errorElement: <RouteError />,
            },
            {
                path: 'settings/vip',
                handle: { crumb: () => <Link to={'/settings/vip'}>{t("common:nav.vips")}</Link> },
                loader: vipLoader,
                element: <VipSettings />,
                errorElement: <RouteError />,
            },
                {
                    path: 'settings/external-api',
                    handle: { crumb: () => <Link to={'/settings/external-api'}>{t("common:nav.externalApi")}</Link> },
                    element: <ExternalApiSettings />,
                    errorElement: <RouteError />,
                },
            {
                path: 'settings/console-admins',
                handle: { crumb: () => <Link to={'/settings/console-admins'}>{t("common:nav.consoleAdmins")}</Link> },
                element: <ConsoleAdminSettings />,
                loader: consoleAdminSettingsLoader,
                action: consoleAdminSettingsAction,
                errorElement: <RouteError />,
            },
            {
                path: 'settings/profanity-filter',
                handle: { crumb: () => <span>{t("common:nav.profanityFilter")}</span> },
                element: <ProfanityFilterSettings />,
                loader: profanityFilterLoader,
                action: profanityFilterAction,
                errorElement: <RouteError />,
            },
            {
                path: 'settings/welcome-message',
                handle: { crumb: () => <span>{t("common:nav.welcomeMessage")}</span> },
                element: <WelcomeMessageSettings />,
                loader: welcomeMessageLoader,
                action: welcomeMessageAction,
                errorElement: <RouteError />,
            },
            {
                path: 'settings/broadcast-message',
                handle: { crumb: () => <span>{t("common:nav.broadcastMessage")}</span> },
                element: <BroadcastMessageSettings />,
                loader: broadcastMessageLoader,
                action: broadcastMessageAction,
                errorElement: <RouteError />,
            },
            {
                path: 'settings/autosettings',
                handle: { crumb: () => <span>{t("common:nav.autosettings")}</span> },
                element: <AutoSettings />,
                loader: autosettingsLoader,
                action: autosettingsAction,
                errorElement: <RouteError />,
            },
            {
                path: 'settings/maps',
                element: <MapsManager />,
                loader: mapsManagerLoader,
                errorElement: <RouteError />,
                id: "maps",
                children: [
                    {
                        path: 'change',
                        element: <MapList />,
                        errorElement: <RouteError />,
                    },
                    {
                        path: 'rotation',
                        element: <MapRotation />,
                        errorElement: <RouteError />,
                        children: [
                            {
                                path: '',
                                index: true,
                                loader: mapRotationBuilderLoader,
                                element: <MapRotationBuilder />,
                            },
                            {
                                path: 'settings',
                                loader: mapRotationSettingsLoader,
                                element: <MapRotationSettings />,
                            }
                        ]
                    },
                    {
                        path: 'votemap',
                        element: <Votemap />,
                        errorElement: <RouteError />,
                        children: [
                            {
                                path: '',
                                index: true,
                                element: <VotemapStatus />,
                                loader: votemapStatusLoader,
                            },
                            {
                                path: 'whitelist',
                                element: <VotemapBuilder />,
                                loader: votemapBuilderLoader,
                            },{
                                path: 'settings',
                                element: <VotemapSettings />,
                                loader: votemapSettingsLoader,
                            }
                        ]
                    },
                    {
                        path: 'objectives',
                        element: <MapObjectives />,
                        loader: mapObjectivesLoader,
                        errorElement: <MapObjectivesError />
                    }
                ],
            },
            {
                path: 'settings/templates',
                handle: { crumb: () => <span>{t("common:nav.templates")}</span> },
                element: <TemplatesSettings />,
                children: [
                    {
                        path: ':category',
                        handle: { crumb: () => <span>{t("common:nav.detail")}</span> },
                        loader: templatesLoader,
                        action: templatesAction,
                        errorElement: <RouteError />,
                        element: <TemplatesDetail />,
                    },
                ]
            },
            {
                path: '/settings/:category/:type',
                element: <ConfigDetail />,
                errorElement: <RouteError />,
                loader: configLoader,
                action: configAction,
            },
            {
                path: 'stats',
                errorElement: <RouteError />,
                handle: { crumb: () => <span>{t("common:nav.stats")}</span> },
                children: [
                    {
                        path: 'live-game',
                        handle: { crumb: () => <Link to={'/stats/live-game'}>{t("common:nav.liveGame")}</Link> },
                        element: <LiveGamePage />,
                        loader: liveGameLoader,
                        errorElement: <RouteError />,
                    },
                    {
                        path: 'live-sessions',
                        handle: { crumb: () => <Link to={'/stats/live-sessions'}>{t("common:nav.liveSessions")}</Link> },
                        element: <LiveSessionStats />,
                        errorElement: <RouteError />,
                    },
                    {
                        path: 'games',
                        handle: { crumb: () => <Link to={'/stats/games'}>{t("common:nav.games")}</Link> },
                        element: <GamesLayout />,
                        children: [
                            {
                                path: '',
                                index: true,
                                loader: gamesLoader,
                                element: <GamesPage />,
                                errorElement: <RouteError />,
                            },
                            {
                                path: ':gameId',
                                handle: { crumb: (data) => <span>{data?.gameId}</span> },
                                element: <GameDetailsPage />,
                                errorElement: <RouteError />,
                            }
                        ]
                    }
                ]
            }
        ]
    },
    {
        path: '/login',
        element: <Login />,
        errorElement: <RouteError />,
        action: loginAction,
        loader: loginLoader,
    },
]); 

export default router;
