import { useGlobalStore } from "@/stores/global-state";
import { useMemo } from "react";
import OnlineUsersCard from "@/components/shared/card/UsersCard";
import { useTranslation } from 'react-i18next';

const VIPWatchedCard = () => {
  const { t } = useTranslation('dashboard');
  const onlinePlayersState = useGlobalStore((state) => state.onlinePlayers);
  const onlinePlayers = Array.isArray(onlinePlayersState) ? onlinePlayersState : [];

  const vips = useMemo(
    () =>
      onlinePlayers
        .filter((player) => player.is_vip)
        .map((player) => ({
          id: player.player_id,
          name: player.name,
          avatar: player.profile?.steaminfo?.profile?.avatar,
        })),
    [onlinePlayers]
  );

  const watchedPlayers = useMemo(
    () =>
      onlinePlayers
        .filter((player) => player?.profile?.watchlist?.is_watched)
        .map((player) => ({
          id: player.player_id,
          name: player.name,
          avatar: player.profile?.steaminfo?.profile?.avatar,
        })),
    [onlinePlayers]
  );

  return (
    <OnlineUsersCard
      title={t('vipWatched.title')}
      onlineUsers={[
        { group: "VIP", label: `${t('vipWatched.vip')} (${vips.length})`, users: vips },
        { group: "Watched", label: `${t('vipWatched.watched')} (${watchedPlayers.length})`, users: watchedPlayers },
      ]}
    />
  );
};

export default VIPWatchedCard; 