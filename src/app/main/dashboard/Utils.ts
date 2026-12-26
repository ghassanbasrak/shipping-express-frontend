import { tokens } from "src/brand/tokens";
import type { User } from "src/app/auth/user";
import { hasOperationPermission } from "src/app/auth/permissions";
export const canViewDashboard = (user: User) =>
  user.role === "admin" && hasOperationPermission("dashboard", "view", user);
/**
 * Deprecated rolling aliases still accepted by every dashboard endpoint
 * (OpenAPI: "Deprecated aliases: today, yesterday, last_week, last_month").
 * They are kept as a labelled legacy option so "yesterday" stays reachable.
 */
export const dashboardPeriods = {
  today: "today",
  yesterday: "yesterday",
  lastWeek: "last_week",
  lastMonth: "last_month",
} as const;
export const revenuePeriods = {
  day: "day",
  week: "week",
  month: "month",
  quarter: "quarter",
  year: "year",
} as const;
/**
 * Operations selector: the spec's calendar periods (to date, Asia/Riyadh)
 * first, then the legacy aliases. Revenue keeps calendar periods only.
 */
export const dashboardOperationPeriodOptions = [
  ...Object.values(revenuePeriods),
  ...Object.values(dashboardPeriods),
] as string[];
export const dashboardFlowTypes = {
  local: "local",
  international: "international",
  cod: "cod",
} as const;
export const dashboardMerchantSort = {
  orders: "orders",
  sales: "sales",
  growth: "growth",
} as const;
/**
 * Values accepted by the `status` query of total-summary (OpenAPI enum).
 * "all" means the parameter is omitted. `order`/`refundedToCustomer` are
 * process-flow stage names, not shipment statuses, and are not offered here.
 */
export const dashboardShipmentStatuses = {
  all: "all",
  pending: "pending",
  failed: "failed",
  processing: "processing",
  delivered: "delivered",
  returned: "returned",
  canceled: "canceled",
  cancelRequest: "cancelRequest",
} as const;
export const toDashboardPeriodTitle = (value: string) =>
  ({
    today: "TODAY",
    yesterday: "YESTERDAY",
    last_week: "LAST_WEEK",
    last_month: "LAST_MONTH",
    day: "DAY",
    week: "WEEK",
    month: "MONTH",
    quarter: "QUARTER",
    year: "YEAR",
  })[value] || value;
export const toDashboardFlowTitle = (value: string) =>
  ({ local: "LOCAL", international: "INTERNATIONAL", cod: "COD" })[value] ||
  value;
export const toDashboardFlowColor = (value: string) =>
  ({
    local: tokens.color.chart[1],
    international: tokens.color.chart[4],
    cod: tokens.color.chart[5],
  })[value] || tokens.color.solid.muted;
export const toDashboardStageTitle = (value: string) =>
  ({
    order: "ORDER_RECEIVED",
    processing: "PROCESSING",
    delivered: "DELIVERED",
    canceled: "CANCELED",
    returned: "RETURNED",
    refundedToCustomer: "REFUNDED_TO_CUSTOMER",
    all: "ALL_STATUSES",
  })[value] || value;
export const toDashboardStatusTitle = (value: string) =>
  ({
    all: "ALL_STATUSES",
    pending: "STATUS_PENDING",
    failed: "STATUS_FAILED",
    processing: "PROCESSING",
    delivered: "DELIVERED",
    returned: "RETURNED",
    canceled: "CANCELED",
    cancelRequest: "STATUS_CANCEL_REQUEST",
  })[value] || value;
export const toDashboardSortTitle = (value: string) =>
  ({ orders: "ORDERS_COUNT", sales: "REPORTED_SALES", growth: "GROWTH" })[
    value
  ] || value;
export const dashboardScopeLabel = (...parts: (string | undefined)[]) =>
  parts.filter(Boolean).join(" · ");
