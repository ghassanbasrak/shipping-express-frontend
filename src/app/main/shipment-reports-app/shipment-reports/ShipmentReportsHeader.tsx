import { Button } from "@mui/material";
import { useTranslation } from "react-i18next";
import FuseSvgIcon from "@fuse/core/FuseSvgIcon";
import FeatureHeader, {
  FeatureHeaderRow,
  FeatureHeaderHeading,
  FeatureHeaderActions,
} from "app/shared-components/feature-header/FeatureHeader";
import { OverviewSelect } from "app/shared-components/overview/Overview";
import { useAppDispatch } from "app/store/hooks";
import DashboardApi from "../../dashboard/DashboardApi";
import ShippingCompaniesApi from "../../shipping-companies-app/ShippingCompaniesApi";
import {
  carrierReportScopes,
  shipmentReportPeriods,
  toCarrierReportScopeTitle,
  toShipmentReportPeriodTitle,
  type CarrierReportScope,
} from "../Utils";

export default function ShipmentReportsHeader({
  period,
  onPeriod,
  scope,
  onScope,
}: {
  period: string;
  onPeriod: (value: string) => void;
  scope: CarrierReportScope;
  onScope: (value: CarrierReportScope) => void;
}) {
  const { t } = useTranslation("shipmentReportsApp"),
    dispatch = useAppDispatch();
  return (
    <FeatureHeader>
      <FeatureHeaderRow>
        <div className="flex-1 min-w-0">
          <FeatureHeaderHeading feature="shipment-reports-app">
            {t("SHIPMENT_REPORTS")}
          </FeatureHeaderHeading>
        </div>
        <FeatureHeaderActions>
          <Button
            className="rounded-[10px] shadow-none whitespace-nowrap min-h-44"
            variant="outlined"
            color="primary"
            data-testid="shipment-reports-refresh"
            startIcon={
              <FuseSvgIcon size={20}>heroicons-outline:refresh</FuseSvgIcon>
            }
            onClick={() => {
              dispatch(DashboardApi.util.invalidateTags(["DashboardOverview"]));
              dispatch(
                ShippingCompaniesApi.util.invalidateTags(["ShippingCompanies"]),
              );
            }}
          >
            {t("REFRESH")}
          </Button>
        </FeatureHeaderActions>
      </FeatureHeaderRow>
      <div className="flex flex-wrap items-start gap-16 min-w-0">
        <OverviewSelect
          label={t("PERIOD")}
          value={period}
          onChange={onPeriod}
          testId="shipment-reports-period"
          options={shipmentReportPeriods.map((value) => ({
            value,
            label: t(toShipmentReportPeriodTitle(value)),
          }))}
        />
        <OverviewSelect
          label={t("SHIPMENT_TYPE")}
          value={scope}
          onChange={(value) => onScope(value as CarrierReportScope)}
          testId="shipment-reports-type"
          options={carrierReportScopes.map((value) => ({
            value,
            label: t(toCarrierReportScopeTitle(value)),
          }))}
        />
        <span className="text-12 text-text-secondary self-center">
          {t("PERIOD_NOTE")}
        </span>
      </div>
    </FeatureHeader>
  );
}
