import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  FormControlLabel,
  Grid,
  TextField,
  Typography,
} from "@mui/material";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { fetchApi, get } from "@/config/fetch";
import { LoadingBox } from "@/components/LoadingBox";
import { PageHeader } from "@/components/PageHeader";
import { toast } from "react-toastify";

const queryKeys = {
  externalApiConfig: ["externalApiConfig"],
  externalVips: ["externalVips"],
  externalBans: ["externalBans"],
  externalKillCheckConfig: ["externalKillCheckConfig"],
  externalKillWhitelists: ["externalKillWhitelists"],
};

// Test API Connection
function TestConnection() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: queryKeys.externalApiConfig,
    queryFn: () => get("test_external_api"),
  });

  const testMutation = useMutation({
    mutationFn: () => get("test_external_api"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.externalApiConfig });
      toast.success("Connection test completed");
    },
    onError: (err) => {
      toast.error(`Connection test failed: ${err.message}`);
    },
  });

  if (isLoading) return <LoadingBox />;
  if (error) return <Alert severity="error">{error.message}</Alert>;

  return (
    <Card sx={{ mb: 3 }}>
      <CardContent>
        <Typography variant="h6" gutterBottom>
          API Connection Status
        </Typography>
        <Alert
          severity={data?.result?.connected ? "success" : "warning"}
          sx={{ mb: 2 }}
        >
          {data?.result?.connected
            ? "Connected to external API"
            : "Not connected to external API"}
        </Alert>
        <Box sx={{ mb: 2 }}>
          <Typography variant="body2">
            <strong>Enabled:</strong> {data?.result?.enabled ? "Yes" : "No"}
          </Typography>
          <Typography variant="body2">
            <strong>Base URL:</strong> {data?.result?.base_url || "Not configured"}
          </Typography>
          <Typography variant="body2">
            <strong>Server ID:</strong> {data?.result?.server_id || "Not configured"}
          </Typography>
        </Box>
        <Button
          variant="contained"
          color="primary"
          onClick={() => testMutation.mutate()}
          disabled={testMutation.isPending}
        >
          Test Connection
        </Button>
      </CardContent>
    </Card>
  );
}

// VIP Management
function VipManagement() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [playerId, setPlayerId] = useState("");
  const [description, setDescription] = useState("");
  const [days, setDays] = useState(0);
  const [forever, setForever] = useState(true);

  const { data: vipsData, isLoading: vipsLoading } = useQuery({
    queryKey: queryKeys.externalVips,
    queryFn: () => get("get_external_vips"),
  });

  const addVipMutation = useMutation({
    mutationFn: (data) =>
      fetchApi("add_external_vip", {
        method: "PUT",
        body: data,
      }),
    onSuccess: () => {
      toast.success("VIP added successfully");
      queryClient.invalidateQueries({ queryKey: queryKeys.externalVips });
      setPlayerId("");
      setDescription("");
      setDays(0);
    },
    onError: (err) => {
      toast.error(`Failed to add VIP: ${err.message}`);
    },
  });

  const removeVipMutation = useMutation({
    mutationFn: (player_id) =>
      fetchApi("remove_external_vip", {
        method: "DELETE",
        body: { player_id },
      }),
    onSuccess: () => {
      toast.success("VIP removed successfully");
      queryClient.invalidateQueries({ queryKey: queryKeys.externalVips });
    },
    onError: (err) => {
      toast.error(`Failed to remove VIP: ${err.message}`);
    },
  });

  const handleAddVip = () => {
    if (!playerId) {
      toast.error("Player ID is required");
      return;
    }
    addVipMutation.mutate({
      player_id: playerId,
      description,
      days,
      forever,
    });
  };

  if (vipsLoading) return <LoadingBox />;

  const vips = vipsData?.result || [];

  return (
    <Card sx={{ mb: 3 }}>
      <CardContent>
        <Typography variant="h6" gutterBottom>
          VIP Management
        </Typography>

        <Grid container spacing={2} sx={{ mb: 3 }}>
          <Grid item xs={12} md={4}>
            <TextField
              fullWidth
              label="Player ID (Steam ID)"
              value={playerId}
              onChange={(e) => setPlayerId(e.target.value)}
              size="small"
            />
          </Grid>
          <Grid item xs={12} md={4}>
            <TextField
              fullWidth
              label="Description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              size="small"
            />
          </Grid>
          <Grid item xs={12} md={2}>
            <TextField
              fullWidth
              label="Days (0 = forever)"
              type="number"
              value={days}
              onChange={(e) => setDays(parseInt(e.target.value) || 0)}
              size="small"
              disabled={forever}
            />
          </Grid>
          <Grid item xs={12} md={2}>
            <FormControlLabel
              control={
                <Checkbox
                  checked={forever}
                  onChange={(e) => setForever(e.target.checked)}
                />
              }
              label="Forever"
            />
          </Grid>
          <Grid item xs={12}>
            <Button
              variant="contained"
              color="primary"
              onClick={handleAddVip}
              disabled={addVipMutation.isPending || !playerId}
            >
              Add VIP
            </Button>
          </Grid>
        </Grid>

        <Typography variant="subtitle2" gutterBottom>
          Current VIPs ({vips.length})
        </Typography>
        <Box sx={{ maxHeight: 300, overflow: "auto" }}>
          {vips.map((vip, idx) => (
            <Box
              key={idx}
              sx={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                p: 1,
                borderBottom: 1,
                borderColor: "divider",
              }}
            >
              <Box>
                <Typography variant="body2">{vip.player_id}</Typography>
                <Typography variant="caption" color="text.secondary">
                  {vip.description} - {vip.forever ? "Forever" : `${vip.day} days`}
                </Typography>
              </Box>
              <Button
                size="small"
                color="error"
                variant="outlined"
                onClick={() => removeVipMutation.mutate(vip.player_id)}
              >
                Remove
              </Button>
            </Box>
          ))}
          {vips.length === 0 && (
            <Typography variant="body2" color="text.secondary">
              No VIPs configured
            </Typography>
          )}
        </Box>
      </CardContent>
    </Card>
  );
}

// Ban Management
function BanManagement() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [playerId, setPlayerId] = useState("");
  const [reason, setReason] = useState("");
  const [hours, setHours] = useState(0);
  const [forever, setForever] = useState(true);

  const { data: bansData, isLoading: bansLoading } = useQuery({
    queryKey: queryKeys.externalBans,
    queryFn: () => get("get_external_bans"),
  });

  const addBanMutation = useMutation({
    mutationFn: (data) =>
      fetchApi("add_external_ban", {
        method: "PUT",
        body: data,
      }),
    onSuccess: () => {
      toast.success("Ban added successfully");
      queryClient.invalidateQueries({ queryKey: queryKeys.externalBans });
      setPlayerId("");
      setReason("");
      setHours(0);
    },
    onError: (err) => {
      toast.error(`Failed to add ban: ${err.message}`);
    },
  });

  const removeBanMutation = useMutation({
    mutationFn: (player_id) =>
      fetchApi("remove_external_ban", {
        method: "DELETE",
        body: { player_id },
      }),
    onSuccess: () => {
      toast.success("Ban removed successfully");
      queryClient.invalidateQueries({ queryKey: queryKeys.externalBans });
    },
    onError: (err) => {
      toast.error(`Failed to remove ban: ${err.message}`);
    },
  });

  const handleAddBan = () => {
    if (!playerId) {
      toast.error("Player ID is required");
      return;
    }
    if (!reason) {
      toast.error("Reason is required");
      return;
    }
    addBanMutation.mutate({
      player_id: playerId,
      reason,
      hours,
      forever,
    });
  };

  if (bansLoading) return <LoadingBox />;

  const bans = bansData?.result || [];

  return (
    <Card sx={{ mb: 3 }}>
      <CardContent>
        <Typography variant="h6" gutterBottom>
          Ban Management
        </Typography>

        <Grid container spacing={2} sx={{ mb: 3 }}>
          <Grid item xs={12} md={4}>
            <TextField
              fullWidth
              label="Player ID (Steam ID)"
              value={playerId}
              onChange={(e) => setPlayerId(e.target.value)}
              size="small"
            />
          </Grid>
          <Grid item xs={12} md={4}>
            <TextField
              fullWidth
              label="Reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              size="small"
            />
          </Grid>
          <Grid item xs={12} md={2}>
            <TextField
              fullWidth
              label="Hours (0 = forever)"
              type="number"
              value={hours}
              onChange={(e) => setHours(parseInt(e.target.value) || 0)}
              size="small"
              disabled={forever}
            />
          </Grid>
          <Grid item xs={12} md={2}>
            <FormControlLabel
              control={
                <Checkbox
                  checked={forever}
                  onChange={(e) => setForever(e.target.checked)}
                />
              }
              label="Forever"
            />
          </Grid>
          <Grid item xs={12}>
            <Button
              variant="contained"
              color="error"
              onClick={handleAddBan}
              disabled={addBanMutation.isPending || !playerId || !reason}
            >
              Add Ban
            </Button>
          </Grid>
        </Grid>

        <Typography variant="subtitle2" gutterBottom>
          Current Bans ({bans.length})
        </Typography>
        <Box sx={{ maxHeight: 300, overflow: "auto" }}>
          {bans.map((ban, idx) => (
            <Box
              key={idx}
              sx={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                p: 1,
                borderBottom: 1,
                borderColor: "divider",
              }}
            >
              <Typography variant="body2">{ban}</Typography>
              <Button
                size="small"
                color="success"
                variant="outlined"
                onClick={() => removeBanMutation.mutate(ban)}
              >
                Remove
              </Button>
            </Box>
          ))}
          {bans.length === 0 && (
            <Typography variant="body2" color="text.secondary">
              No bans configured
            </Typography>
          )}
        </Box>
      </CardContent>
    </Card>
  );
}

// Kill Check Configuration
function KillCheckConfig() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const { data: configData, isLoading: configLoading } = useQuery({
    queryKey: queryKeys.externalKillCheckConfig,
    queryFn: () => get("get_external_kill_check_config"),
  });

  const [config, setConfig] = useState({
    kill_ban: true,
    max_level: 10,
    kill_streak_threshold: 20,
    kd_threshold: 3.0,
    min_kills_for_kd_check: 20,
  });

  useEffect(() => {
    if (configData?.result && configData.result.kill_ban !== undefined) {
      setConfig(configData.result);
    }
  }, [configData]);

  const configMutation = useMutation({
    mutationFn: (data) =>
      fetchApi("set_external_kill_check_config", {
        method: "PUT",
        body: data,
      }),
    onSuccess: () => {
      toast.success("Kill check configuration updated");
      queryClient.invalidateQueries({ queryKey: queryKeys.externalKillCheckConfig });
    },
    onError: (err) => {
      toast.error(`Failed to update configuration: ${err.message}`);
    },
  });

  const handleSave = () => {
    configMutation.mutate(config);
  };

  if (configLoading) return <LoadingBox />;

  return (
    <Card sx={{ mb: 3 }}>
      <CardContent>
        <Typography variant="h6" gutterBottom>
          Kill Check Configuration
        </Typography>

        <Grid container spacing={2}>
          <Grid item xs={12}>
            <FormControlLabel
              control={
                <Checkbox
                  checked={config.kill_ban}
                  onChange={(e) =>
                    setConfig({ ...config, kill_ban: e.target.checked })
                  }
                />
              }
              label="Enable Kill-based Banning"
            />
          </Grid>
          <Grid item xs={12} md={4}>
            <TextField
              fullWidth
              label="Max Level"
              type="number"
              value={config.max_level}
              onChange={(e) =>
                setConfig({ ...config, max_level: parseInt(e.target.value) || 0 })
              }
              size="small"
            />
          </Grid>
          <Grid item xs={12} md={4}>
            <TextField
              fullWidth
              label="Kill Streak Threshold"
              type="number"
              value={config.kill_streak_threshold}
              onChange={(e) =>
                setConfig({
                  ...config,
                  kill_streak_threshold: parseInt(e.target.value) || 0,
                })
              }
              size="small"
            />
          </Grid>
          <Grid item xs={12} md={4}>
            <TextField
              fullWidth
              label="K/D Threshold"
              type="number"
              inputProps={{ step: 0.1 }}
              value={config.kd_threshold}
              onChange={(e) =>
                setConfig({
                  ...config,
                  kd_threshold: parseFloat(e.target.value) || 0,
                })
              }
              size="small"
            />
          </Grid>
          <Grid item xs={12} md={4}>
            <TextField
              fullWidth
              label="Min Kills for K/D Check"
              type="number"
              value={config.min_kills_for_kd_check}
              onChange={(e) =>
                setConfig({
                  ...config,
                  min_kills_for_kd_check: parseInt(e.target.value) || 0,
                })
              }
              size="small"
            />
          </Grid>
          <Grid item xs={12}>
            <Button
              variant="contained"
              color="primary"
              onClick={handleSave}
              disabled={configMutation.isPending}
            >
              Save Configuration
            </Button>
          </Grid>
        </Grid>
      </CardContent>
    </Card>
  );
}

export default function ExternalApiSettings() {
  const { t } = useTranslation();

  return (
    <Box>
      <PageHeader title="External API Integration" />
      <Alert severity="info" sx={{ mb: 3 }}>
        Configure integration with external HLL Manager API for centralized VIP,
        ban, and kill check management.
      </Alert>

      <TestConnection />
      <VipManagement />
      <BanManagement />
      <KillCheckConfig />
    </Box>
  );
}
