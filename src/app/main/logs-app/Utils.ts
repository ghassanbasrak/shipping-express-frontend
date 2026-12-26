import type { User } from "src/app/auth/user";
import ILog, { ILogData } from "./models/ILog";
export const logsType = {
  transaction: "transaction",
  payment: "payment",
  shipment: "shipment",
  user: "user",
  request: "request",
  subscription: "subscription",
  notification: "notification",
  coupon: "coupon",
} as const;
export const toLogsTypeTitle = (type: string) =>
  ({
    transaction: "TRANSACTION",
    payment: "PAYMENT",
    shipment: "SHIPMENT",
    user: "USER",
    request: "REQUEST",
    subscription: "SUBSCRIPTION",
    notification: "NOTIFICATION",
    coupon: "COUPON",
  })[type] || "SHIPMENT";
export const toLogsTypeColor = (type: string) =>
  ({
    transaction: "bg-status-info-bg text-status-info-fg",
    payment: "bg-status-success-bg text-status-success-fg",
    shipment: "bg-status-error-bg text-status-error-fg",
    user: "bg-status-info-bg text-status-info-fg",
    request: "bg-status-error-bg text-status-error-fg",
    subscription: "bg-status-success-bg text-status-success-fg",
    notification: "bg-status-info-bg text-status-info-fg",
    coupon: "bg-status-success-bg text-status-success-fg",
  })[type] || "bg-status-info-bg text-status-info-fg";
export const canViewLogs = (user: User) => user?.role === "admin";
export const logSnapshots = (log: ILog): ILogData[] => {
  const data = log.meta?.data ?? log.data;
  return Array.isArray(data) ? data : data ? [data] : [];
};
export function logShipmentPath(log: ILog) {
  const data = logSnapshots(log)[0],
    shipment = log.shipment || data?.shipment;
  // A snapshot id can name a transaction/request. Only explicit shipment references identify the live route.
  const id =
    shipment?.id || shipment?._id || log.shipmentId || data?.shipmentId;
  if (!id) return null;
  return `/shipments/${encodeURIComponent(shipment?.shippingCompanyId || data?.shippingCompanyId || "all")}/${encodeURIComponent(shipment?.method || data?.method || "all")}/${encodeURIComponent(id)}`;
}
export const invalidLogDates = (filters: {
  dateFromFilter?: string;
  dateToFilter?: string;
  dateFromInvalid?: boolean;
  dateToInvalid?: boolean;
}) =>
  !!(
    filters.dateFromInvalid ||
    filters.dateToInvalid ||
    (filters.dateFromFilter &&
      !Number.isFinite(Date.parse(filters.dateFromFilter))) ||
    (filters.dateToFilter &&
      !Number.isFinite(Date.parse(filters.dateToFilter))) ||
    (filters.dateFromFilter &&
      filters.dateToFilter &&
      filters.dateFromFilter > filters.dateToFilter)
  );
