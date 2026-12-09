/**
 * Tolerant, pure mappers for the admin dashboard read endpoints.
 *
 * The backend OpenAPI document has no response schemas for most dashboard
 * endpoints (only /v1/admin/dashboard/alerts documents its three counters), so
 * these helpers accept snake_case and camelCase variants of the keys the UI
 * already reads and a single `data` envelope. They never fabricate values:
 * a key that is absent or non-numeric maps to `null` ("unavailable"), which is
 * different from a real `0`. A response that has none of the expected keys is
 * reported as `unexpected`, which is different from a successful empty result.
 */
import { overviewNumber } from "app/shared-components/overview/Utils";

export type DashboardRecord = Record<string, unknown>;
export type DashboardResponseState = "ok" | "unexpected";

export const isDashboardRecord = (value: unknown): value is DashboardRecord =>
  !!value && typeof value === "object" && !Array.isArray(value);

/** Returns the record that carries `knownKeys`, unwrapping one `data` level. */
export const unwrapDashboardRecord = (
  response: unknown,
  knownKeys: readonly string[],
): DashboardRecord | null => {
  if (!isDashboardRecord(response)) return null;
  if (knownKeys.some((key) => key in response)) return response;
  if (isDashboardRecord(response.data)) return response.data;
  return response;
};

/** First numeric value among `keys`; `null` when absent or not numeric. */
export const readDashboardNumber = (
  record: DashboardRecord | null | undefined,
  keys: readonly string[],
): number | null => {
  if (!record) return null;
  for (const key of keys) {
    if (key in record) {
      const n = overviewNumber(record[key]);
      if (n !== null) return n;
    }
  }
  return null;
};

export const readDashboardString = (
  record: DashboardRecord | null | undefined,
  keys: readonly string[],
): string | undefined => {
  if (!record) return undefined;
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return undefined;
};

export type DashboardMetric = {
  state: DashboardResponseState;
  value: number | null;
  change: number | null;
  currency?: string;
  period?: string;
};

type MetricKeys = {
  value: readonly string[];
  change?: readonly string[];
};

export const dashboardMetricKeys = {
  activeMerchants: {
    value: ["activeMerchants", "active_merchants"],
    change: [
      "activeMerchantsChange",
      "active_merchants_change",
      "change",
    ],
  },
  shipmentsTotal: {
    value: ["total", "totalShipments", "total_shipments"],
    change: ["change"],
  },
  revenue: {
    value: ["revenue", "totalRevenue", "total_revenue"],
    change: ["change"],
  },
  growth: {
    value: ["growth", "growthPercentage", "growth_percentage"],
    change: [],
  },
} satisfies Record<string, MetricKeys>;

/**
 * Maps a single-number summary response. `state` is `unexpected` when the
 * payload is not an object or no recognised value key holds a number, so the
 * card can show "unavailable" instead of a misleading 0.
 */
export const mapDashboardMetric = (
  response: unknown,
  keys: MetricKeys,
): DashboardMetric => {
  const record = unwrapDashboardRecord(response, [
    ...keys.value,
    ...(keys.change || []),
  ]);
  const value = readDashboardNumber(record, keys.value);
  return {
    state: value === null ? "unexpected" : "ok",
    value,
    change: readDashboardNumber(record, keys.change || []),
    currency: readDashboardString(record, ["currency"]),
    period: readDashboardString(record, ["period"]),
  };
};

export type DashboardRows =
  | { state: "ok"; rows: DashboardRecord[]; skipped: number }
  | { state: "unexpected" };

export const dashboardRowWrapperKeys = [
  "data",
  "results",
  "merchants",
  "items",
] as const;

const findArray = (
  value: unknown,
  keys: readonly string[],
  depth: number,
): unknown[] | null => {
  if (Array.isArray(value)) return value;
  if (!isDashboardRecord(value) || depth <= 0) return null;
  for (const key of keys) {
    const found = findArray(value[key], keys, depth - 1);
    if (found) return found;
  }
  return null;
};

/**
 * Accepts a bare array or an array wrapped in `data`/`results`/`merchants`
 * (up to two levels). An empty array is a valid empty result; anything else is
 * `unexpected`. Non-object entries are skipped and counted.
 */
export const unwrapDashboardRows = (
  response: unknown,
  wrapperKeys: readonly string[] = dashboardRowWrapperKeys,
): DashboardRows => {
  const list = findArray(response, wrapperKeys, 3);
  if (!list) return { state: "unexpected" };
  const rows = list.filter(isDashboardRecord);
  return { state: "ok", rows, skipped: list.length - rows.length };
};

export type DashboardMerchantRow = {
  name?: string;
  orders: number | null;
  sales: number | null;
  growth: number | null;
  currency?: string;
};

export const mapDashboardMerchantRow = (
  row: DashboardRecord,
): DashboardMerchantRow => {
  const nested = isDashboardRecord(row.merchant) ? row.merchant : undefined;
  return {
    name:
      readDashboardString(row, [
        "merchant_name",
        "merchantName",
        "name",
        "company_name",
        "companyName",
      ]) ||
      (typeof row.merchant === "string" && row.merchant.trim()
        ? row.merchant.trim()
        : undefined) ||
      readDashboardString(nested, ["name", "companyName", "company_name"]),
    orders: readDashboardNumber(row, [
      "orders_count",
      "ordersCount",
      "orders",
      "total_orders",
      "totalOrders",
    ]),
    sales: readDashboardNumber(row, [
      "total_sales",
      "totalSales",
      "sales",
    ]),
    growth: readDashboardNumber(row, [
      "growth_percentage",
      "growthPercentage",
      "growth",
    ]),
    currency: readDashboardString(row, ["currency"]),
  };
};

export const dashboardAlertKeys = {
  urgent_support_tickets: ["urgent_support_tickets", "urgentSupportTickets"],
  shipments_delayed: ["shipments_delayed", "shipmentsDelayed"],
  pending_payments: ["pending_payments", "pendingPayments"],
  // Not in the OpenAPI response schema; rendered only when present.
  merchants_need_approval: ["merchants_need_approval", "merchantsNeedApproval"],
} as const;
export type DashboardAlertKey = keyof typeof dashboardAlertKeys;
export type DashboardAlertValues = Record<DashboardAlertKey, number | null>;

export const mapDashboardAlerts = (
  response: unknown,
): { state: DashboardResponseState; values: DashboardAlertValues } => {
  const allKeys = Object.values(dashboardAlertKeys).flat();
  const record = unwrapDashboardRecord(response, allKeys);
  const values = Object.fromEntries(
    (Object.keys(dashboardAlertKeys) as DashboardAlertKey[]).map((key) => [
      key,
      readDashboardNumber(record, dashboardAlertKeys[key]),
    ]),
  ) as DashboardAlertValues;
  // Only the three documented counters decide whether the payload is usable.
  const documented = [
    values.urgent_support_tickets,
    values.shipments_delayed,
    values.pending_payments,
  ];
  return {
    state: documented.every((v) => v === null) ? "unexpected" : "ok",
    values,
  };
};

export const dashboardActivityKeys = {
  new_orders: ["new_orders", "newOrders"],
  shipments_sent: ["shipments_sent", "shipmentsSent"],
  deliveries_completed: ["deliveries_completed", "deliveriesCompleted"],
  new_merchants: ["new_merchants", "newMerchants"],
} as const;
export type DashboardActivityKey = keyof typeof dashboardActivityKeys;

export const mapDashboardActivity = (
  response: unknown,
): {
  state: DashboardResponseState;
  values: Record<DashboardActivityKey, number | null>;
  timeFilter?: string;
} => {
  const record = unwrapDashboardRecord(response, [
    ...Object.values(dashboardActivityKeys).flat(),
  ]);
  const values = Object.fromEntries(
    (Object.keys(dashboardActivityKeys) as DashboardActivityKey[]).map(
      (key) => [key, readDashboardNumber(record, dashboardActivityKeys[key])],
    ),
  ) as Record<DashboardActivityKey, number | null>;
  return {
    state: Object.values(values).every((v) => v === null)
      ? "unexpected"
      : "ok",
    values,
    timeFilter: readDashboardString(record, ["time_filter", "timeFilter"]),
  };
};

export const dashboardFlowStageKeys = {
  order: ["order"],
  processing: ["processing"],
  delivered: ["delivered"],
  canceled: ["canceled"],
  returned: ["returned"],
  refundedToCustomer: ["refundedToCustomer", "refunded_to_customer"],
} as const;
export type DashboardFlowStage = keyof typeof dashboardFlowStageKeys;
export type DashboardFlowStages = Record<DashboardFlowStage, number | null>;
export type DashboardFlowScope = "local" | "international" | "cod";

const stageKeyList = Object.values(dashboardFlowStageKeys).flat();

const readStages = (value: unknown): DashboardFlowStages | null => {
  if (!isDashboardRecord(value)) return null;
  if (!stageKeyList.some((key) => key in value)) return null;
  return Object.fromEntries(
    (Object.keys(dashboardFlowStageKeys) as DashboardFlowStage[]).map(
      (stage) => [
        stage,
        readDashboardNumber(value, dashboardFlowStageKeys[stage]),
      ],
    ),
  ) as DashboardFlowStages;
};

/**
 * process-flow returns stage counts keyed by shipment type
 * (`{local, international, cod}`) in the source contract. The OpenAPI document
 * also allows a `type` filter, so a flat stage object is accepted as well.
 * Returns `null` when the payload has neither shape.
 */
export const resolveFlowStages = (
  response: unknown,
  scope: DashboardFlowScope,
): DashboardFlowStages | null => {
  const record = unwrapDashboardRecord(response, [
    "local",
    "international",
    "cod",
    ...stageKeyList,
  ]);
  if (!record) return null;
  return readStages(record[scope]) || readStages(record);
};

const addNullable = (a: number | null, b: number | null) =>
  a === null || b === null ? null : a + b;

/**
 * Carrier-analytics flow. `all` means "local + international" (COD overlaps
 * those counts, see COD_STAGE_SCOPE), which needs both keyed entries; a flat
 * stage object is used as returned.
 */
export const resolveCarrierFlowStages = (
  response: unknown,
  scope: DashboardFlowScope | "all",
): DashboardFlowStages | null => {
  if (scope !== "all") return resolveFlowStages(response, scope);
  const record = unwrapDashboardRecord(response, [
    "local",
    "international",
    "cod",
    ...stageKeyList,
  ]);
  if (!record) return null;
  const local = readStages(record.local),
    international = readStages(record.international);
  if (local && international)
    return Object.fromEntries(
      (Object.keys(dashboardFlowStageKeys) as DashboardFlowStage[]).map(
        (stage) => [stage, addNullable(local[stage], international[stage])],
      ),
    ) as DashboardFlowStages;
  if (local || international) return null;
  return readStages(record);
};

export const carrierRateStages = [
  "delivered",
  "returned",
  "canceled",
] as const;
export type CarrierRateStage = (typeof carrierRateStages)[number];
const carrierTotalStages = [
  "order",
  "processing",
  "delivered",
  "canceled",
  "returned",
] as const;

export type CarrierRates = {
  /** Sum of the five reported stage counts; null if any is unavailable. */
  total: number | null;
  rows: { stage: CarrierRateStage; count: number | null; rate: number | null }[];
};

/**
 * Rate = count / total (as a percentage). ASSUMPTION: the reported stages
 * (order, processing, delivered, canceled, returned) are mutually exclusive, so
 * their sum is the total. This is unverified against the backend; the UI shows
 * the denominator so it can be checked. A zero or unavailable total yields
 * `null` (unavailable), never 0%.
 */
export const carrierStageRates = (
  stages: DashboardFlowStages | null,
): CarrierRates => {
  const counts = stages ? carrierTotalStages.map((s) => stages[s]) : [];
  const total =
    stages && counts.every((n): n is number => n !== null)
      ? counts.reduce((sum, n) => sum + n, 0)
      : null;
  return {
    total,
    rows: carrierRateStages.map((stage) => {
      const count = stages ? stages[stage] : null;
      return {
        stage,
        count,
        rate:
          count !== null && total !== null && total > 0
            ? (count / total) * 100
            : null,
      };
    }),
  };
};
