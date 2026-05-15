import { useGlobalStore } from "@/stores/global-state";
import { useMemo } from "react";
import OnlineUsersCard from "@/components/shared/card/UsersCard";
import { useTranslation } from 'react-i18next';

const ModeratorsCard = () => {
  const { t } = useTranslation('dashboard');
  const onlinePlayersState = useGlobalStore((state) => state.onlinePlayers);
  const onlineCrconModsState = useGlobalStore((state) => state.onlineCrconMods);
  const onlineIngameModsState = useGlobalStore((state) => state.onlineIngameMods);

  const onlinePlayers = Array.isArray(onlinePlayersState) ? onlinePlayersState : [];
  const onlineCrconMods = Array.isArray(onlineCrconModsState) ? onlineCrconModsState : [];
  const onlineIngameMods = Array.isArray(onlineIngameModsState) ? onlineIngameModsState : [];

  const ingameMods = useMemo(
    () =>
      onlineIngameMods.map((mod) => ({
        id: mod.id,
        name: mod.username,
        avatar: onlinePlayers.find(
          (player) => player.player_id === mod.player_id
        )?.profile?.steaminfo?.profile?.avatar,
      })),
    [onlineIngameMods, onlinePlayers]
  );

  const crconMods = useMemo(
    () =>
      onlineCrconMods.map((mod) => ({
        id: mod.id,
        name: mod.username,
        avatar: onlinePlayers.find(
          (player) => player.player_id === mod.player_id
        )?.profile?.steaminfo?.profile?.avatar,
      })),
    [onlineCrconMods, onlinePlayers]
  );

  return (
    <OnlineUsersCard
      title={t('moderators.title')}
      onlineUsers={[
        { group: "CRCON", label: `${t('moderators.crcon')} (${crconMods.length})`, users: crconMods, manageLink: "/admin" },
        {
          group: "In-Game",
          label: `${t('moderators.inGame')} (${ingameMods.length})`,
          users: ingameMods,
          manageLink: "/settings/console-admins",
        },
      ]}
    />
  );
};

export default ModeratorsCard; 