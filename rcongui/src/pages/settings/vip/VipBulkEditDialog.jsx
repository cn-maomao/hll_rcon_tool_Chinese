import { useState } from "react";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Tabs,
  Tab,
  Box,
  Typography,
  Stack,
} from "@mui/material";
import { LocalizationProvider } from "@mui/x-date-pickers";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import { DesktopDateTimePicker } from "@mui/x-date-pickers";
import dayjs from "dayjs";
import Padlock from "@/components/shared/Padlock";
import { TimePickerButtons } from "@/components/shared/TimePickerButtons";
import { useTranslation } from "react-i18next";

const INDEFINITE_EXPIRATION = "3000-01-01T00:00:00+00:00";

const TabPanel = ({ children, value, index, ...other }) => (
  <div role="tabpanel" hidden={value !== index} {...other}>
    {value === index && <Box sx={{ p: 3 }}>{children}</Box>}
  </div>
);

export const VipBulkEditDialog = ({
  open,
  onClose,
  onConfirm,
  selectedCount,
}) => {
  const { t } = useTranslation("settings");
  const [tab, setTab] = useState(0);
  const [expiration, setExpiration] = useState(dayjs().add(5, "minutes"));
  const [indefinitely, setIndefinitely] = useState(false);
  const [extensionAmount, setExtensionAmount] = useState(dayjs());

  const extensionDiff = extensionAmount.diff(dayjs());

  const handleTabChange = (_, newValue) => {
    setTab(newValue);
  };

  const handleConfirm = () => {
    onConfirm({
      mode: tab === 0 ? "set" : "extend",
      value: tab === 0 ? (indefinitely ? null : expiration) : extensionAmount,
    });
    handleClose();
  };

  const handleClose = () => {
    setExtensionAmount(dayjs());
    setIndefinitely(false);
    setExpiration(dayjs().add(5, "minutes"));
    onClose();
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle>{t("vip.editVipExpiration", { count: selectedCount })}</DialogTitle>
      <DialogContent>
        <Tabs value={tab} onChange={handleTabChange}>
          <Tab label={t("vip.setExpiration")} />
          <Tab label={t("vip.extendTime")} />
        </Tabs>

        <TabPanel value={tab} index={0}>
          <Stack spacing={2}>
            <LocalizationProvider dateAdapter={AdapterDayjs}>
              <DesktopDateTimePicker
                label={t("vip.expiration")}
                value={expiration}
                onChange={setExpiration}
                format="LLL"
                maxDateTime={dayjs(INDEFINITE_EXPIRATION)}
                disabled={indefinitely}
                disablePast={true}
              />
            </LocalizationProvider>
            <Stack>
              <TimePickerButtons
                amount={1}
                unit="hour"
                expirationTimestamp={expiration}
                setExpirationTimestamp={setExpiration}
                enablePast={true}
              />
              <TimePickerButtons
                amount={1}
                unit="day"
                expirationTimestamp={expiration}
                setExpirationTimestamp={setExpiration}
                enablePast={true}
              />
              <TimePickerButtons
                amount={1}
                unit="month"
                expirationTimestamp={expiration}
                setExpirationTimestamp={setExpiration}
                enablePast={true}
              />
            </Stack>
            <Padlock
              checked={indefinitely}
              handleChange={setIndefinitely}
              label={t("vip.neverExpires")}
            />
          </Stack>
        </TabPanel>

        <TabPanel value={tab} index={1}>
          <Stack spacing={2}>
            <Typography>
              <Box
                component="span"
                fontWeight="bold"
                sx={{
                  color: extensionDiff > 0 ? "success.main" : "warning.main",
                }}
              >
                {extensionDiff > 0 ? t("vip.extend") + " " : t("vip.reduce") + " "}
              </Box>
              {t("vip.expirationTimeForAll") + " "}
              <Box
                component="span"
                fontWeight="bold"
                sx={{
                  color: extensionDiff > 0 ? "success.main" : "warning.main",
                }}
              >
                {dayjs.duration(extensionDiff).humanize()}
              </Box>
              <Typography variant="caption" color="text.secondary">
                {` (${dayjs
                  .duration(extensionDiff)
                  .asHours()
                  .toFixed(0)} ${t("vip.hours")})`}
              </Typography>
            </Typography>
            <Stack>
              <TimePickerButtons
                amount={1}
                unit="hour"
                expirationTimestamp={extensionAmount}
                setExpirationTimestamp={setExtensionAmount}
                enablePast={true}
              />
              <TimePickerButtons
                amount={1}
                unit="day"
                expirationTimestamp={extensionAmount}
                setExpirationTimestamp={setExtensionAmount}
                enablePast={true}
              />
              <TimePickerButtons
                amount={1}
                unit="month"
                expirationTimestamp={extensionAmount}
                setExpirationTimestamp={setExtensionAmount}
                enablePast={true}
              />
            </Stack>
          </Stack>
        </TabPanel>
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose}>{t("common:actions.cancel")}</Button>
        <Button
          variant="contained"
          color="primary"
          onClick={() => handleConfirm()}
        >
          {t("common:actions.apply")}
        </Button>
      </DialogActions>
    </Dialog>
  );
};
