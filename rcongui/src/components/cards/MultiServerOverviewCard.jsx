import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  Box,
  Button,
  Card,
  CardContent,
  CardHeader,
  Chip,
  Divider,
  Stack,
  Typography,
} from "@mui/material";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { useGlobalStore } from "@/stores/global-state";

const MultiServerOverviewCard = () => {
  const { t } = useTranslation(["dashboard", "common"]);
  const serverState = useGlobalStore((state) => state.serverState);
  const status = useGlobalStore((state) => state.status);
  const remoteServers = useGlobalStore((state) => state.servers);

  const servers = useMemo(() => {
    const localServer =
      serverState || status
        ? {
            ...(serverState || {}),
            ...(status || {}),
            online: Boolean(status),
            link: serverState?.link || window.location.origin,
            reachable: Boolean(serverState),
          }
        : null;

    const normalizedRemoteServers = Array.isArray(remoteServers) ? remoteServers : [];

    return [localServer, ...normalizedRemoteServers]
      .filter(Boolean)
      .sort((a, b) => Number(a.server_number ?? 9999) - Number(b.server_number ?? 9999));
  }, [remoteServers, serverState, status]);

  const getServerUrl = (server) => {
    if (server?.link) {
      return server.link;
    }
    if (server?.port) {
      const currentUrl = new URL(window.location.origin);
      currentUrl.port = String(server.port);
      return currentUrl.toString();
    }
    return null;
  };

  const getServerMapName = (server) => {
    const map = server?.map;
    if (!map) {
      return null;
    }
    if (typeof map === "string") {
      return map;
    }
    if (typeof map === "object") {
      return map.pretty_name || map.map?.pretty_name || map.id || null;
    }
    return null;
  };

  return (
    <Card sx={{ height: "100%" }}>
      <CardHeader title={t("dashboard:multiServer.title")} />
      <CardContent>
        {servers.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            {t("dashboard:multiServer.noServers")}
          </Typography>
        ) : (
          <Stack spacing={1.5}>
            {servers.map((server, index) => {
              const serverUrl = getServerUrl(server);
              return (
                <Box key={`${server.server_number}-${server.host || server.port || index}`}>
                  <Stack
                    direction={{ xs: "column", sm: "row" }}
                    justifyContent="space-between"
                    spacing={1}
                  >
                    <Box sx={{ minWidth: 0 }}>
                      <Stack
                        direction="row"
                        spacing={1}
                        alignItems="center"
                        sx={{ mb: 0.5, flexWrap: "wrap" }}
                      >
                        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                          {server.short_name || server.name || t("dashboard:multiServer.notAvailable")}
                        </Typography>
                        <Chip
                          size="small"
                          color={server.online ? "success" : "default"}
                          label={t(
                            `common:status.${server.online ? "online" : "offline"}`
                          )}
                        />
                      </Stack>
                      <Typography variant="body2" color="text.secondary">
                        {t("dashboard:multiServer.serverNumber", {
                          number: server.server_number ?? "?",
                        })}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {t("dashboard:multiServer.playerSlots")}:{" "}
                        {server.current_players != null && server.max_players != null
                          ? `${server.current_players}/${server.max_players}`
                          : t("dashboard:multiServer.notAvailable")}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {t("dashboard:multiServer.currentMap")}:{" "}
                        {getServerMapName(server) ||
                          t("dashboard:multiServer.notAvailable")}
                      </Typography>
                    </Box>
                    {serverUrl ? (
                      <Box sx={{ display: "flex", alignItems: "center" }}>
                        <Button
                          size="small"
                          variant="outlined"
                          href={serverUrl}
                          target="_blank"
                          rel="noreferrer"
                          endIcon={<OpenInNewIcon />}
                        >
                          {t("dashboard:multiServer.openPanel")}
                        </Button>
                      </Box>
                    ) : null}
                  </Stack>
                  {index < servers.length - 1 ? <Divider sx={{ mt: 1.5 }} /> : null}
                </Box>
              );
            })}
          </Stack>
        )}
      </CardContent>
    </Card>
  );
};

export default MultiServerOverviewCard;
