import type { User } from "src/app/auth/user";
import { revenuePeriods } from "../dashboard/Utils";

// Administrator-only: the process-flow endpoint lives under shipments/admin.
// No separate feature grant exists for this report, so none is aliased.
export const canViewShipmentReports = (user: User | null) =>
  user?.role === "admin";

export const shipmentReportPeriods = Object.values(revenuePeriods);
export type CarrierReportScope = "all" | "local" | "international" | "cod";
// "cod" is intentionally not offered: COD stages are all-carrier in the source
// contract (dashboard COD_STAGE_SCOPE), so per-carrier rows would repeat the same
// numbers. Re-add once the backend confirms companyId is honoured for type=cod.
export const carrierReportScopes: CarrierReportScope[] = [
  "all",
  "local",
  "international",
];
export const toCarrierReportScopeTitle = (value: string) =>
  ({
    all: "TYPE_ALL",
    local: "LOCAL",
    international: "INTERNATIONAL",
    cod: "COD",
  })[value] || value;
export const toShipmentReportPeriodTitle = (value: string) =>
  ({
    day: "DAY",
    week: "WEEK",
    month: "MONTH",
    quarter: "QUARTER",
    year: "YEAR",
  })[value] || value;
// Same lookup as the dashboard carrier filter; the list is not paginated here.
export const carrierLookupArgs = { page: 0, pageSize: 100 };
