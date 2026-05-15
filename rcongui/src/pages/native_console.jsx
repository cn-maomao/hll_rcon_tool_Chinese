import { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { cmd } from '@/utils/fetchUtils';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Grid from '@mui/material/Grid2';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Chip from '@mui/material/Chip';
import Autocomplete from '@mui/material/Autocomplete';
import InputAdornment from '@mui/material/InputAdornment';
import Stack from '@mui/material/Stack';
import CircularProgress from '@mui/material/CircularProgress';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import StarIcon from '@mui/icons-material/Star';
import StarBorderIcon from '@mui/icons-material/StarBorder';
import SendIcon from '@mui/icons-material/Send';
import ClearIcon from '@mui/icons-material/Clear';
import HistoryIcon from '@mui/icons-material/History';
import TerminalIcon from '@mui/icons-material/Terminal';
import { useGlobalStore } from '@/stores/global-state';

const EMPTY_SUGGESTIONS = { suggestions: [] };

// 命令历史记录项组件
const CommandHistoryItem = ({ item, onToggleFavorite, onReRun }) => {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <Box
      sx={{
        p: 2,
        borderBottom: 1,
        borderColor: 'divider',
        bgcolor: item.success ? 'background.default' : 'error.light',
        opacity: item.favorite ? 1 : 0.7,
        '&:hover': {
          bgcolor: item.success ? 'action.hover' : 'error.lighter',
        },
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography variant="body2" sx={{ fontFamily: 'monospace', fontWeight: 'bold' }}>
            {item.command}
          </Typography>
          <Chip
            label={`Server ${item.server_id ?? 'default'}`}
            size="small"
            sx={{ height: 20 }}
          />
          {item.favorite && (
            <StarIcon sx={{ fontSize: 16, color: 'warning.main' }} />
          )}
        </Box>
        <Box sx={{ display: 'flex', gap: 0.5 }}>
          <Tooltip title={item.favorite ? '取消收藏' : '收藏'}>
            <IconButton
              size="small"
              onClick={() => onToggleFavorite(item.command)}
              sx={{ opacity: isHovered ? 1 : 0 }}
            >
              {item.favorite ? <StarIcon fontSize="small" /> : <StarBorderIcon fontSize="small" />}
            </IconButton>
          </Tooltip>
          <Tooltip title="重新执行">
            <IconButton
              size="small"
              onClick={() => onReRun(item.command)}
              sx={{ opacity: isHovered ? 1 : 0 }}
            >
              <SendIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      </Box>
      <Typography
        variant="body2"
        sx={{
          fontFamily: 'monospace',
          fontSize: '0.8rem',
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-all',
          color: item.success ? 'text.secondary' : 'error.dark',
        }}
      >
        {item.output || 'No output'}
      </Typography>
      <Typography variant="caption" sx={{ color: 'text.disabled', mt: 0.5, display: 'block' }}>
        {new Date(item.executed_at).toLocaleString()}
      </Typography>
    </Box>
  );
};

// 主组件
const NativeConsole = () => {
  const queryClient = useQueryClient();
  const currentServerNumber = useGlobalStore((state) => state.serverState?.server_number);

  const [command, setCommand] = useState('');
  const [output, setOutput] = useState('');
  const [showHistory, setShowHistory] = useState(true);
  const [filterFavorites, setFilterFavorites] = useState(false);
  const [serverFilter, setServerFilter] = useState('all');
  const consoleEndRef = useRef(null);
  const [suggestions, setSuggestions] = useState([]);

  // 执行命令
  const executeMutation = useMutation({
    mutationFn: async (cmdText) => {
      return await cmd.EXECUTE_NATIVE_COMMAND({
        payload: {
          server_id: currentServerNumber,
          command: cmdText,
        },
      });
    },
    onSuccess: (data) => {
      setOutput(data?.output || data?.error || '');
      queryClient.invalidateQueries({ queryKey: ['nativeConsoleHistory'] });
    },
    onError: (error) => {
      setOutput(`Error: ${error.message}`);
    },
  });

  // 获取历史记录
  const { data: history = [] } = useQuery({
    queryKey: ['nativeConsoleHistory', serverFilter, filterFavorites],
    queryFn: async () => {
      const params = {
        limit: 100,
        favorites_only: filterFavorites,
      };
      if (serverFilter !== 'all') {
        params.server_id = parseInt(serverFilter, 10);
      }
      return await cmd.GET_NATIVE_CONSOLE_HISTORY({ params });
    },
    refetchInterval: 5000,
  });

  // 获取命令建议
  const { data: suggestionsData = EMPTY_SUGGESTIONS } = useQuery({
    queryKey: ['nativeConsoleSuggestions', command],
    queryFn: async () => {
      if (!command) {
        return EMPTY_SUGGESTIONS;
      }
      return await cmd.GET_NATIVE_CONSOLE_SUGGESTIONS({
        params: { prefix: command },
      });
    },
    enabled: command.length > 0,
  });

  useEffect(() => {
    setSuggestions(suggestionsData?.suggestions || []);
  }, [suggestionsData]);

  // 切换收藏
  const toggleFavoriteMutation = useMutation({
    mutationFn: async (cmdText) => {
      return await cmd.TOGGLE_NATIVE_COMMAND_FAVORITE({
        payload: { command: cmdText },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['nativeConsoleHistory'] });
    },
  });

  // 滚动到底部
  useEffect(() => {
    if (output && consoleEndRef.current) {
      consoleEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [output]);

  const handleExecute = () => {
    if (!command.trim()) return;
    executeMutation.mutate(command);
    setCommand('');
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleExecute();
    }
  };

  const handleClear = () => {
    setOutput('');
    setCommand('');
  };

  const handleReRun = (cmdText) => {
    setCommand(cmdText);
    executeMutation.mutate(cmdText);
  };

  const handleToggleFavorite = (cmdText) => {
    toggleFavoriteMutation.mutate(cmdText);
  };

  return (
    <Box sx={{ p: 3, height: 'calc(100vh - 64px)', overflow: 'auto' }}>
      <Typography variant="h4" sx={{ mb: 3, display: 'flex', alignItems: 'center', gap: 1 }}>
        <TerminalIcon />
        原生 RCON 控制台
      </Typography>

      <Grid container spacing={3} sx={{ height: 'calc(100vh - 180px)' }}>
        {/* 左侧：命令输入和输出 */}
        <Grid size={{ xs: 12, lg: 8 }}>
          <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
            <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column', p: 2 }}>
              {/* 输出区域 */}
              <Box
                sx={{
                  flex: 1,
                  bgcolor: 'background.default',
                  borderRadius: 1,
                  p: 2,
                  mb: 2,
                  overflow: 'auto',
                  fontFamily: 'monospace',
                  fontSize: '0.9rem',
                  border: 1,
                  borderColor: 'divider',
                }}
              >
                {output ? (
                  <Typography
                    component="pre"
                    sx={{
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-all',
                      m: 0,
                    }}
                  >
                    {output}
                  </Typography>
                ) : (
                  <Typography sx={{ color: 'text.disabled', textAlign: 'center', mt: 4 }}>
                    命令执行结果将显示在这里
                  </Typography>
                )}
                <div ref={consoleEndRef} />
              </Box>

              {/* 命令输入 */}
              <Autocomplete
                freeSolo
                options={suggestions}
                value={command}
                onInputChange={(event, newValue) => {
                  setCommand(newValue || '');
                }}
                onChange={(event, newValue) => {
                  if (typeof newValue === 'string') {
                    setCommand(newValue);
                  }
                }}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    placeholder="输入 RCON 命令..."
                    variant="outlined"
                    multiline
                    maxRows={4}
                    onKeyDown={handleKeyPress}
                    InputProps={{
                      ...params.InputProps,
                      endAdornment: (
                        <InputAdornment position="end">
                          <Stack direction="row" spacing={1}>
                            <Tooltip title="清空">
                              <IconButton onClick={handleClear} size="small">
                                <ClearIcon />
                              </IconButton>
                            </Tooltip>
                            <Button
                              variant="contained"
                              onClick={handleExecute}
                              disabled={executeMutation.isPending || !command.trim()}
                              startIcon={executeMutation.isPending ? <CircularProgress size={20} /> : <SendIcon />}
                            >
                              执行
                            </Button>
                          </Stack>
                        </InputAdornment>
                      ),
                    }}
                  />
                )}
              />
            </CardContent>
          </Card>
        </Grid>

        {/* 右侧：历史记录 */}
        <Grid size={{ xs: 12, lg: 4 }}>
          <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
            <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column', p: 0 }}>
              {/* 工具栏 */}
              <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider' }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                  <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <HistoryIcon />
                    历史记录
                  </Typography>
                  <Tooltip title={showHistory ? '隐藏历史' : '显示历史'}>
                    <IconButton
                      size="small"
                      onClick={() => setShowHistory(!showHistory)}
                    >
                      <HistoryIcon />
                    </IconButton>
                  </Tooltip>
                </Box>
                <Stack direction="row" spacing={1} sx={{ mb: 1 }}>
                  <FormControl size="small" sx={{ minWidth: 120 }}>
                    <InputLabel>服务器</InputLabel>
                    <Select
                      value={serverFilter}
                      label="服务器"
                      onChange={(e) => setServerFilter(e.target.value)}
                    >
                      <MenuItem value="all">全部</MenuItem>
                      <MenuItem value={String(currentServerNumber ?? '')}>当前服务器</MenuItem>
                    </Select>
                  </FormControl>
                  <Chip
                    label={filterFavorites ? '仅收藏' : '全部'}
                    onClick={() => setFilterFavorites(!filterFavorites)}
                    color={filterFavorites ? 'warning' : 'default'}
                    variant={filterFavorites ? 'filled' : 'outlined'}
                    sx={{ cursor: 'pointer' }}
                  />
                </Stack>
              </Box>

              {/* 历史列表 */}
              {showHistory && (
                <Box sx={{ flex: 1, overflow: 'auto' }}>
                  {history.length === 0 ? (
                    <Typography sx={{ color: 'text.disabled', textAlign: 'center', mt: 4 }}>
                      暂无历史记录
                    </Typography>
                  ) : (
                    history.map((item, index) => (
                      <CommandHistoryItem
                        key={`${item.command}-${item.executed_at}-${index}`}
                        item={item}
                        onToggleFavorite={handleToggleFavorite}
                        onReRun={handleReRun}
                      />
                    ))
                  )}
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};

export default NativeConsole;
