import { useQuery } from "@tanstack/react-query";
import { cmd } from "@/utils/fetchUtils";
import { Divider, Stack } from "@mui/material";
import ScrollableCard from "@/components/shared/card/ScrollableCard";
import { MapDetailsCardCompact } from "@/pages/settings/maps/MapDetailsCard";
import { useMemo } from "react";
import { useTranslation } from 'react-i18next';

const MapRotationCard = () => {
  const { t } = useTranslation('dashboard');
  const { data: mapRotationResponse = [] } = useQuery({
    queryKey: ["map-rotation"],
    queryFn: async () => await cmd.GET_MAP_ROTATION(),
  });

  const mapRotation = useMemo(() => {
    if (Array.isArray(mapRotationResponse)) {
      return mapRotationResponse;
    }

    if (Array.isArray(mapRotationResponse?.maps)) {
      return mapRotationResponse.maps;
    }

    return [];
  }, [mapRotationResponse]);

  return (
    <ScrollableCard sx={{ height: "100%" }} title={t('mapRotation.title')}>
      <Stack divider={<Divider sx={{ my: 0.2 }} />}>
        {mapRotation.map((map) => (
          <MapDetailsCardCompact key={map.id} mapLayer={map} />
        ))}
      </Stack>
    </ScrollableCard>
  );
};

export default MapRotationCard;
