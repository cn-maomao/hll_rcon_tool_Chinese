import Table from "@/components/table/Table";
import {
  Stack,
  Typography,
  Button,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Divider,
  Box,
} from "@mui/material";
import { memo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  useReactTable,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  getFilteredRowModel,
} from "@tanstack/react-table";
import { TableToolbar } from "@/components/table/TableToolbar";
import { DebouncedSearchInput } from "@/components/shared/DebouncedSearchInput";
import { TablePagination } from "@/components/table/TablePagination";
import ConfirmButton from "@/components/shared/ConfirmButton";

const VipTable = memo(
  ({
    data,
    columns,
    isLoading,
    isFetching,
    handleBulkRemove,
    editSelected,
  }) => {
    const { t } = useTranslation("settings");
    const [pagination, setPagination] = useState({
      pageIndex: 0,
      pageSize: 50,
    });
    const [globalFilter, setGlobalFilter] = useState("");
    const [columnVisibility, setColumnVisibility] = useState({
      player_id: false,
    });
    const [columnFilters, setColumnFilters] = useState([
      { id: "status", value: "" },
    ]);

    const table = useReactTable({
      data: data || [],
      columns,
      getCoreRowModel: getCoreRowModel(),
      getPaginationRowModel: getPaginationRowModel(),
      getSortedRowModel: getSortedRowModel(),
      getFilteredRowModel: getFilteredRowModel(),
      onPaginationChange: setPagination,
      onGlobalFilterChange: setGlobalFilter,
      onColumnVisibilityChange: setColumnVisibility,
      onFiltersChange: setColumnFilters,
      globalFilterFn: "includesString",
      state: {
        pagination,
        globalFilter,
        columnVisibility,
        filters: columnFilters,
      },
    });

    const rowsCount = table.getRowCount();
    const selectedRows = table.getSelectedRowModel().rows.length;

    return (
      <Stack
        component="section"
        sx={{ width: "100%", bgcolor: "background.paper" }}
      >
        <Stack
          direction="row"
          alignItems="center"
          spacing={1}
          sx={{ width: "100%", p: 1 }}
        >
          <Button
            disabled={selectedRows === 0 || isFetching}
            variant="contained"
            color="primary"
            size="small"
            onClick={() => editSelected(table)}
          >
            {t("vip.editSelected")}
          </Button>
          <ConfirmButton
            buttonText={t("vip.removeSelected")}
            title={t("vip.removeSelectedTitle")}
            description={t("vip.removeSelectedDesc", { count: selectedRows })}
            onConfirm={() => handleBulkRemove(table)}
            disabled={selectedRows === 0 || isFetching}
            buttonProps={{
              variant: "contained",
              color: "error",
              size: "small",
            }}
          />
        </Stack>
        <TableToolbar>
          <Stack
            direction="row"
            alignItems="center"
            spacing={1}
            sx={{ width: "100%", p: 1 }}
          >
            <DebouncedSearchInput
              placeholder={t("vip.searchPlayerPlaceholder")}
              onChange={(value) => {
                setGlobalFilter(value);
              }}
            />
            <Box sx={{ flexGrow: 1 }} />
            <StatusFilter
              value={
                table
                  .getState()
                  .columnFilters.find((filter) => filter.id === "status")?.value
              }
              onChange={(value) => {
                table.setColumnFilters([{ id: "status", value }]);
              }}
            />
          </Stack>
          <Divider orientation="horizontal" flexItem sx={{ width: "100%" }} />
          <Stack
            direction="row"
            alignItems="center"
            flexWrap="wrap"
            spacing={2}
            sx={{ width: "100%", p: 1 }}
          >
            <Typography variant="body2">
              {t("vip.selected", { selected: selectedRows, total: rowsCount })}
            </Typography>
            <Box sx={{ flexGrow: 1 }} />
            <TablePagination table={table} />
          </Stack>
        </TableToolbar>
        <Table table={table} isLoading={isLoading} isFetching={isFetching} />
      </Stack>
    );
  }
);

export const StatusFilter = ({ value, onChange }) => {
  const { t } = useTranslation("settings");
  return (
    <FormControl sx={{ minWidth: 120 }} size="small">
      <InputLabel id="status-filter-label">{t("vip.status")}</InputLabel>
      <Select
        labelId="status-filter-label"
        id="status-filter"
        value={value || ""}
        label={t("vip.status")}
        onChange={(event) => onChange(event.target.value)}
      >
        <MenuItem value="">
          <em>{t("vip.all")}</em>
        </MenuItem>
        <MenuItem value="active">{t("vip.active")}</MenuItem>
        <MenuItem value="expired">{t("vip.expired")}</MenuItem>
      </Select>
    </FormControl>
  );
};

export default VipTable;
