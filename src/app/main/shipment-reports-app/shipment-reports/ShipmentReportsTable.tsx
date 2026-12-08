import {
  Alert,
  Button,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from "@mui/material";
import { useTranslation } from "react-i18next";
import { tokens } from "src/brand/tokens";
import { overviewCount, overviewRate } from "app/shared-components/overview/Utils";
import { useGetDashboardFlowQuery } from "../../dashboard/DashboardApi";
import {
  carrierRateStages,
  carrierStageRates,
  resolveCarrierFlowStages,
} from "../../dashboard/responseMappers";
import { useGetShippingCompaniesQuery } from "../../shipping-companies-app/ShippingCompaniesApi";
import type IShippingCompany from "../../shipping-companies-app/models/IShippingCompany";
import { carrierLookupArgs, type CarrierReportScope } from "../Utils";

const stageColor = {
  delivered: tokens.color.solid.success,
  returned: tokens.color.solid.warning,
  canceled: tokens.color.solid.error,
} as const;
// Column widths: flex x 100 = minWidth (names/status 1.3, numbers 0.7-0.9).
const columns = [
  { key: "CARRIER", flex: 1.3 },
  { key: "TOTAL", flex: 0.7 },
  { key: "DELIVERED", flex: 0.9 },
  { key: "RETURNED", flex: 0.9 },
  { key: "CANCELED", flex: 0.9 },
  { key: "STATUS", flex: 1.3 },
];

export default function ShipmentReportsTable({
  period,
  scope,
}: {
  period: string;
  scope: CarrierReportScope;
}) {
  const { t } = useTranslation("shipmentReportsApp"),
    carriers = useGetShippingCompaniesQuery(carrierLookupArgs, {
      refetchOnMountOrArgChange: true,
    }),
    // Inactive carriers are skipped; a missing flag is treated as active.
    companies = (carriers.currentData?.results || []).filter(
      (company) => company.isActive !== false,
    );
  return (
    <div className="flex flex-col gap-16 p-16 min-w-0">
      {carriers.isError && (
        <Alert
          severity="warning"
          action={
            <Button size="small" onClick={() => carriers.refetch()}>
              {t("RETRY_CARRIERS")}
            </Button>
          }
        >
          {t("CARRIERS_FAILED")}
        </Alert>
      )}
      {(carriers.currentData?.results?.length || 0) >=
        carrierLookupArgs.pageSize && (
        <Alert severity="info">
          {t("CARRIERS_TRUNCATED", { count: carrierLookupArgs.pageSize })}
        </Alert>
      )}
      {carriers.isFetching && carriers.currentData === undefined ? (
        <Skeleton height={160} />
      ) : carriers.currentData && !companies.length ? (
        <Alert severity="info">{t("NO_CARRIERS")}</Alert>
      ) : companies.length ? (
        <TableContainer>
          <Table size="small" data-testid="shipment-reports-table">
            <TableHead>
              <TableRow>
                {columns.map((column) => (
                  <TableCell
                    key={column.key}
                    sx={{ minWidth: column.flex * 100, width: `${column.flex}%` }}
                  >
                    {t(column.key)}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {companies.map((company) => (
                <CarrierRow
                  key={company.id}
                  company={company}
                  period={period}
                  scope={scope}
                />
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      ) : null}
      <p className="text-12 text-text-secondary md:hidden">{t("SCROLL_HINT")}</p>
      <p className="text-12 text-text-secondary">{t("RATE_NOTE")}</p>
    </div>
  );
}

function CarrierRow({
  company,
  period,
  scope,
}: {
  company: IShippingCompany;
  period: string;
  scope: CarrierReportScope;
}) {
  const { t, i18n } = useTranslation("shipmentReportsApp"),
    // OpenAPI names the filter `type` (the legacy dashboard code sent `types`).
    // `all` omits it and reads local + international from the keyed response.
    query = useGetDashboardFlowQuery(
      {
        period,
        companyId: company.id,
        ...(scope === "all" ? {} : { type: scope }),
      },
      { refetchOnMountOrArgChange: true },
    ),
    loaded = query.currentData !== undefined,
    stages = loaded ? resolveCarrierFlowStages(query.currentData, scope) : null,
    rates = carrierStageRates(stages),
    name = company.name || company.serviceName || company.id,
    retry = (
      <Button size="small" onClick={() => query.refetch()}>
        {t("RETRY")}
      </Button>
    );
  if (!loaded && query.isError)
    return (
      <TableRow data-testid={`carrier-report-${company.id}`}>
        <TableCell>{name}</TableCell>
        <TableCell colSpan={4}>
          <span role="alert">{t("LOAD_FAILED")}</span>
        </TableCell>
        <TableCell>{retry}</TableCell>
      </TableRow>
    );
  if (!loaded)
    return (
      <TableRow data-testid={`carrier-report-${company.id}`}>
        <TableCell>{name}</TableCell>
        <TableCell colSpan={5}>
          <Skeleton width="60%" aria-label={t("LOADING")} />
        </TableCell>
      </TableRow>
    );
  if (!stages)
    return (
      <TableRow data-testid={`carrier-report-${company.id}`}>
        <TableCell>{name}</TableCell>
        <TableCell colSpan={4}>
          <span role="alert">{t("UNEXPECTED_RESPONSE")}</span>
        </TableCell>
        <TableCell>{retry}</TableCell>
      </TableRow>
    );
  return (
    <TableRow data-testid={`carrier-report-${company.id}`}>
      <TableCell>{name}</TableCell>
      <TableCell data-testid={`carrier-total-${company.id}`}>
        {overviewCount(rates.total, i18n.language)}
      </TableCell>
      {carrierRateStages.map((stage) => {
        const row = rates.rows.find((r) => r.stage === stage)!;
        return (
          <TableCell
            key={stage}
            data-testid={`carrier-${stage}-${company.id}`}
            title={row.rate === null ? t("RATE_UNAVAILABLE") : undefined}
          >
            <strong>{overviewCount(row.count, i18n.language)}</strong>{" "}
            <span style={{ color: stageColor[stage] }}>
              ({overviewRate(row.rate, i18n.language)})
            </span>
          </TableCell>
        );
      })}
      <TableCell>
        {query.isError ? (
          <span className="flex items-center gap-8 flex-wrap">
            <span role="alert">{t("REFRESH_FAILED")}</span>
            {retry}
          </span>
        ) : query.isFetching ? (
          t("LOADING")
        ) : rates.total === 0 ? (
          t("NO_SHIPMENTS")
        ) : (
          t("READY")
        )}
      </TableCell>
    </TableRow>
  );
}
