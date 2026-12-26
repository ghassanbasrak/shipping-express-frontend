import { tokens } from "src/brand/tokens";
import { useState } from "react";
import { Autocomplete, Button, TextField } from "@mui/material";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAppDispatch, useAppSelector } from "app/store/hooks";
import { selectUser } from "src/app/auth/user/store/userSlice";
import { hasOperationPermission } from "src/app/auth/permissions";
import {
  OverviewShell,
  OverviewHeader,
  OverviewRefresh,
  OverviewFooter,
  MetricCard,
  OverviewSelect,
  QuickAction,
} from "app/shared-components/overview/Overview";
import {
  overviewCount,
  overviewMoney,
  overviewPercent,
} from "app/shared-components/overview/Utils";
import { canManageStorage } from "../../storage-app/Utils";
import { useGetShippingCompaniesQuery } from "../../shipping-companies-app/ShippingCompaniesApi";
import IShippingCompany from "../../shipping-companies-app/models/IShippingCompany";
import DashboardApi, {
  useGetDashboardActiveMerchantsQuery,
  useGetDashboardShipmentsTotalQuery,
  useGetDashboardRevenueQuery,
  useGetDashboardGrowthQuery,
} from "../DashboardApi";
import {
  dashboardOperationPeriodOptions,
  revenuePeriods,
  dashboardShipmentStatuses,
  dashboardScopeLabel,
  toDashboardPeriodTitle,
  toDashboardStatusTitle,
} from "../Utils";
import { dashboardMetricKeys, mapDashboardMetric } from "../responseMappers";
import ShipmentStages from "./widgets/ShipmentStages";
import MerchantPerformance from "./widgets/MerchantPerformance";
import AttentionPanel from "./widgets/AttentionPanel";
import ActivityPanel from "./widgets/ActivityPanel";
import WmsSummary from "./widgets/WmsSummary";
import StorageApi from "../../storage-app/StorageApi";
export default function DashboardContent() {
  const { t, i18n } = useTranslation("dashboard"),
    user = useAppSelector(selectUser),
    dispatch = useAppDispatch(),
    [period, setPeriod] = useState("month"),
    [revenuePeriod, setRevenuePeriod] = useState("month"),
    [carrier, setCarrier] = useState<IShippingCompany | null>(null),
    [status, setStatus] = useState("all"),
    carriers = useGetShippingCompaniesQuery(
      { page: 0, pageSize: 100 },
      { refetchOnMountOrArgChange: true },
    ),
    common = { period, companyId: carrier?.id },
    options = { refetchOnMountOrArgChange: true },
    merchants = useGetDashboardActiveMerchantsQuery(common, options),
    shipments = useGetDashboardShipmentsTotalQuery(
      { ...common, status },
      options,
    ),
    // Growth is a revenue metric: it follows the revenue period, not the
    // operations period, so it can never contradict the revenue card.
    growth = useGetDashboardGrowthQuery(
      { period: revenuePeriod, companyId: carrier?.id },
      options,
    ),
    revenue = useGetDashboardRevenueQuery(
      { period: revenuePeriod, companyId: carrier?.id },
      options,
    ),
    carrierName = carrier?.name || t("ALL_CARRIERS"),
    // Two independent periods: label every card with the one it really uses.
    operationsScope = dashboardScopeLabel(
      t("SCOPE_OPERATIONS"),
      t(toDashboardPeriodTitle(period)),
      carrierName,
    ),
    revenueScope = dashboardScopeLabel(
      t("SCOPE_REVENUE"),
      t(toDashboardPeriodTitle(revenuePeriod)),
      carrierName,
    ),
    activeMerchantsMetric = mapDashboardMetric(
      merchants.currentData,
      dashboardMetricKeys.activeMerchants,
    ),
    shipmentsMetric = mapDashboardMetric(
      shipments.currentData,
      dashboardMetricKeys.shipmentsTotal,
    ),
    revenueMetric = mapDashboardMetric(
      revenue.currentData,
      dashboardMetricKeys.revenue,
    ),
    growthMetric = mapDashboardMetric(
      growth.currentData,
      dashboardMetricKeys.growth,
    ),
    unexpected = (
      metric: { state: string },
      query: { currentData?: unknown },
    ) =>
      query.currentData !== undefined && metric.state === "unexpected"
        ? t("UNEXPECTED_RESPONSE")
        : undefined,
    carrierOptions = carriers.currentData?.results || [],
    allOptions =
      carrier && !carrierOptions.some((c) => c.id === carrier.id)
        ? [carrier, ...carrierOptions]
        : carrierOptions;
  const refresh = () => {
    dispatch(DashboardApi.util.invalidateTags(["DashboardOverview"]));
    dispatch(
      StorageApi.util.invalidateTags(["StorageProducts", "StorageSupplies"]),
    );
    carriers.refetch();
  };
  return (
    <OverviewShell>
      <div data-testid="administrator-dashboard">
        <OverviewHeader
          feature="dashboard"
          eyebrow="ASHAMCO EXPRESS / OPERATIONS"
          title={t("OPERATIONS_OVERVIEW")}
          description={t("ADMIN_INTRO", { name: user.firstName || "" })}
        >
          <OverviewRefresh onClick={refresh} />
          {hasOperationPermission("shipments", "view", user) && (
            <Button
              color="primary"
              variant="outlined"
              component={Link}
              to="/shipments/all/all"
              className="ov-primary"
            >
              {t("OPEN_SHIPMENTS")}
            </Button>
          )}
        </OverviewHeader>
      </div>
      <div className="ov-toolbar" data-testid="dashboard-filters">
        <div className="ov-filter-group">
          <OverviewSelect
            label={t("OPERATIONS_PERIOD")}
            value={period}
            onChange={setPeriod}
            testId="dashboard-period"
            options={dashboardOperationPeriodOptions.map((value) => ({
              value,
              label: t(toDashboardPeriodTitle(value)),
            }))}
          />
          <span className="ov-toolbar-note">{t("OPERATIONS_SCOPE")}</span>
        </div>
        <div className="ov-filter-group ov-carrier-filter">
          <Autocomplete
            size="small"
            value={carrier}
            options={allOptions}
            getOptionLabel={(option) => option.name || option.id}
            isOptionEqualToValue={(a, b) => a.id === b.id}
            loading={carriers.isFetching}
            onChange={(_, value) => setCarrier(value)}
            renderInput={(params) => (
              <TextField
                {...params}
                label={t("CARRIER")}
                placeholder={t("ALL_CARRIERS")}
                inputProps={{
                  ...params.inputProps,
                  "data-testid": "dashboard-carrier",
                }}
              />
            )}
          />
          <span className="ov-toolbar-note">{t("CARRIER_SCOPE")}</span>
        </div>
        <div className="ov-filter-group">
          <OverviewSelect
            label={t("REVENUE_PERIOD")}
            value={revenuePeriod}
            onChange={setRevenuePeriod}
            testId="dashboard-revenue-period"
            options={Object.values(revenuePeriods).map((value) => ({
              value,
              label: t(toDashboardPeriodTitle(value)),
            }))}
          />
          <span className="ov-toolbar-note">{t("REVENUE_SCOPE")}</span>
        </div>
        {carriers.isError && (
          <Button
            color="primary"
            variant="outlined"
            onClick={() => carriers.refetch()}
          >
            {t("RETRY_CARRIERS")}
          </Button>
        )}
      </div>
      <div className="ov-metrics">
        <MetricCard
          title={t("ACTIVE_MERCHANTS")}
          value={overviewCount(activeMerchantsMetric.value, i18n.language)}
          change={activeMerchantsMetric.change}
          icon="groups"
          scope={operationsScope}
          query={merchants}
          note={unexpected(activeMerchantsMetric, merchants)}
          testId="metric-active-merchants"
        />
        <MetricCard
          title={t("TOTAL_SHIPMENTS")}
          value={overviewCount(shipmentsMetric.value, i18n.language)}
          change={shipmentsMetric.change}
          icon="local_shipping"
          accent={tokens.color.chart[1]}
          scope={operationsScope}
          query={shipments}
          testId="metric-total-shipments"
          note={
            unexpected(shipmentsMetric, shipments) ||
            t(toDashboardStatusTitle(status))
          }
        />
        <MetricCard
          title={t("REPORTED_REVENUE")}
          value={overviewMoney(
            revenueMetric.value,
            i18n.language,
            revenueMetric.currency,
          )}
          change={revenueMetric.change}
          icon="payments"
          accent={tokens.color.chart[5]}
          scope={revenueScope}
          query={revenue}
          note={
            unexpected(revenueMetric, revenue) ||
            (revenueMetric.state === "ok" && !revenueMetric.currency
              ? t("CURRENCY_NOT_PROVIDED")
              : undefined)
          }
          testId="metric-revenue"
        />
        <MetricCard
          title={t("REVENUE_GROWTH")}
          value={overviewPercent(growthMetric.value, i18n.language)}
          icon="trending_up"
          accent={tokens.color.chart[0]}
          scope={dashboardScopeLabel(
            t("SCOPE_REVENUE"),
            t(toDashboardPeriodTitle(growthMetric.period || revenuePeriod)),
            carrierName,
          )}
          query={growth}
          note={unexpected(growthMetric, growth) || t("REPORTED_PERCENTAGE")}
          testId="metric-growth"
        />
      </div>
      {period !== revenuePeriod && (
        <p className="ov-subtle-note" data-testid="dashboard-period-mismatch">
          {t("PERIODS_DIFFER", {
            operations: t(toDashboardPeriodTitle(period)),
            revenue: t(toDashboardPeriodTitle(revenuePeriod)),
          })}
        </p>
      )}
      <div className="ov-inline-controls">
        <OverviewSelect
          label={t("SHIPMENT_METRIC_STATUS")}
          value={status}
          onChange={setStatus}
          testId="dashboard-shipment-status"
          options={Object.values(dashboardShipmentStatuses).map((value) => ({
            value,
            label: t(toDashboardStatusTitle(value)),
          }))}
        />
        <span className="ov-toolbar-note">{t("STATUS_ONLY_TOTAL")}</span>
      </div>
      <div className="ov-grid-main">
        <ShipmentStages
          period={period}
          companyId={carrier?.id}
          companyName={carrier?.name}
        />
        <AttentionPanel period={period} />
      </div>
      <MerchantPerformance
        period={period}
        companyId={carrier?.id}
        companyName={carrier?.name}
      />
      {canManageStorage(user) && <WmsSummary />}
      <div className="ov-grid-equal">
        <ActivityPanel period={period} />
        <section className="ov-section">
          <div className="ov-section-header">
            <div>
              <h2>{t("QUICK_ACTIONS")}</h2>
              <p>{t("QUICK_ACTIONS_HINT")}</p>
            </div>
          </div>
          <div
            className="ov-quick-grid"
            style={{ gridTemplateColumns: "minmax(0,1fr)" }}
          >
            {hasOperationPermission("merchants", "view", user) && (
              <QuickAction
                to="/merchants"
                title={t("MERCHANTS")}
                description={t("REVIEW_MERCHANTS")}
                icon="groups"
              />
            )}
            {hasOperationPermission("withdraw-requests", "view", user) && (
              <QuickAction
                to="/withdraw-requests/all"
                title={t("WITHDRAWALS")}
                description={t("REVIEW_WITHDRAWALS")}
                icon="request_quote"
              />
            )}
          </div>
        </section>
      </div>
      <OverviewFooter />
    </OverviewShell>
  );
}
