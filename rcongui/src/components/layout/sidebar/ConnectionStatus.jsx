import { useGlobalStore } from "@/stores/global-state";
import { ListItem, ListItemText, Stack, Tooltip } from "@mui/material";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faServer, faDesktop } from "@fortawesome/free-solid-svg-icons";
import { HIGHLIGHT } from "./utils";
import { useTranslation } from "react-i18next";

const ConnectionStatus = () => {
  const { t } = useTranslation("common");
  const backendConnected = useGlobalStore((state) => state.serverState);
  const gameConnected = useGlobalStore((state) => state.status);

  return (
    <>
      <ListItem
        sx={{
          height: 20,
          "& .MuiListItemText-root .MuiListItemText-primary": {
            fontSize: "0.75rem",
          },
        }}
      >
        <ListItemText
          sx={{ marginLeft: -0.5 }}
          primary={
            <Stack
              direction={"row"}
              justifyContent={"space-between"}
              alignItems={"center"}
            >
              <Tooltip
                enterDelay={1000}
                enterNextDelay={500}
                title={
                  gameConnected
                    ? t("connection.gameServerConnected")
                    : !backendConnected
                    ? t("connection.gameServerUnknown")
                    : t("connection.gameServerDisconnected")
                }
              >
                <Stack
                  direction={"row"}
                  justifyContent={"start"}
                  alignItems={"center"}
                  gap={0.5}
                >
                  <FontAwesomeIcon
                    icon={faServer}
                    color={
                      !gameConnected || !backendConnected
                        ? HIGHLIGHT.danger
                        : ""
                    }
                  />
                  <div>
                    {gameConnected
                      ? t("status.online")
                      : !backendConnected
                      ? t("status.unknown")
                      : t("status.offline")}
                  </div>
                </Stack>
              </Tooltip>
              <Tooltip
                enterDelay={1000}
                enterNextDelay={500}
                title={
                  backendConnected
                    ? t("connection.crconConnected")
                    : t("connection.crconDisconnected")
                }
              >
                <Stack
                  direction={"row"}
                  justifyContent={"start"}
                  alignItems={"center"}
                  gap={0.5}
                >
                  <FontAwesomeIcon
                    icon={faDesktop}
                    color={!backendConnected ? HIGHLIGHT.danger : ""}
                  />
                  <div>{backendConnected ? t("status.online") : t("status.offline")}</div>
                </Stack>
              </Tooltip>
            </Stack>
          }
        />
      </ListItem>
    </>
  );
};

export default ConnectionStatus;
