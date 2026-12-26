/**
 * Pure summaries for the admin WMS card. Inputs are the raw admin lists from
 * v1/storage/supply-requests/admin and v1/storage/products/admin; both are
 * untyped by the OpenAPI document, so malformed payloads are reported as
 * `unexpected` rather than counted as zero.
 */
import { overviewNumber } from "app/shared-components/overview/Utils";
import { supplyStatuses } from "../storage-app/Utils";

export type WmsSupplySummary =
  | { state: "ok"; total: number; pending: number; unknownStatus: number }
  | { state: "unexpected" };

export const summarizeSupplyRequests = (rows: unknown): WmsSupplySummary => {
  if (!Array.isArray(rows)) return { state: "unexpected" };
  const known = Object.values(supplyStatuses) as string[];
  let pending = 0,
    unknownStatus = 0;
  for (const row of rows) {
    const status =
      row && typeof row === "object"
        ? (row as { status?: unknown }).status
        : undefined;
    if (status === supplyStatuses.pending) pending += 1;
    else if (typeof status !== "string" || !known.includes(status))
      unknownStatus += 1;
  }
  return { state: "ok", total: rows.length, pending, unknownStatus };
};

export type WmsStockSummary =
  | {
      state: "ok";
      /** Inventory lines returned (zero-stock lines included). */
      lines: number;
      /** Lines with a positive, valid available quantity. */
      stockedLines: number;
      /** Sum of IStorageProduct.quantity over lines with a valid quantity. */
      units: number;
      /** Lines whose quantity is missing/negative/non-numeric (not summed). */
      invalidLines: number;
    }
  | { state: "unexpected" };

export const summarizeStoredProducts = (rows: unknown): WmsStockSummary => {
  if (!Array.isArray(rows)) return { state: "unexpected" };
  let units = 0,
    invalidLines = 0,
    stockedLines = 0;
  for (const row of rows) {
    const quantity = overviewNumber(
      row && typeof row === "object"
        ? (row as { quantity?: unknown }).quantity
        : undefined,
    );
    if (quantity === null || !Number.isSafeInteger(quantity) || quantity < 0)
      invalidLines += 1;
    else {
      units += quantity;
      if (quantity > 0) stockedLines += 1;
    }
  }
  if (!Number.isSafeInteger(units)) return { state: "unexpected" };
  return { state: "ok", lines: rows.length, stockedLines, units, invalidLines };
};
