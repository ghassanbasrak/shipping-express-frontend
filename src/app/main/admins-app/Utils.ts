import type { IAdminFeature } from "./models/IAdmin";
export const adminRoles = {
  admin: "admin",
  // ALL APPS - PERMISSIONS
  employee: "employee", // Operational access
};
export const toAdminRoleFeatures = (type: string): IAdminFeature[] => {
  switch (type) {
    case adminRoles.admin:
      return Object.values(featureTypes).map((feature) => ({
        feature,
        accessCreate: true,
        accessUpdate: true,
        accessDelete: true,
        accessView: true,
      }));
    case adminRoles.employee:
      return Object.values(featureTypes)
        .filter(
          (feature) =>
            feature !== featureTypes.shippingCompanies &&
            feature !== featureTypes.coupons &&
            feature !== featureTypes.admins &&
            feature !== featureTypes.applications &&
            ![
              featureTypes.warehouses,
              featureTypes.storageProducts,
              featureTypes.supplyRequests,
            ].includes(feature as never),
        )
        .map((feature) => ({
          feature,
          accessCreate: true,
          accessUpdate: feature !== featureTypes.merchants,
          accessDelete:
            feature === featureTypes.shipments ||
            feature === featureTypes.merchantDues,
          accessView: true,
        }));
  }
  return [];
};
export const featureTypes = {
  warehouses: "warehouses",
  storageProducts: "storage-products",
  supplyRequests: "supply-requests",
  merchants: "merchants",
  shipments: "shipments",
  merchantDues: "merchant-dues",
  shipmentUsers: "shipment-users",
  transactions: "transactions",
  codTransactions: "cod-transactions",
  payments: "payments",
  withdrawRequests: "withdraw-requests",
  bankTransfers: "bank-transfers",
  cancelShipmentRequests: "cancel-shipment-requests",
  merchantStatistics: "merchant-statistics",
  admins: "admins",
  coupons: "coupons",
  shippingCompanies: "shipping-companies",
  alerts: "alerts",
  applications: "applications",
};
export type AdminPermissionAction = "view" | "create" | "update" | "delete";

export const adminPermissionPresetIds = {
  operationsManager: "operations-manager",
  accountant: "accountant",
  technicalSupport: "technical-support",
  warehouseKeeper: "warehouse-keeper",
} as const;

export type AdminPermissionPresetId =
  (typeof adminPermissionPresetIds)[keyof typeof adminPermissionPresetIds];

export interface IAdminPermissionPreset {
  id: AdminPermissionPresetId;
  /** i18n keys (adminsApp namespace). */
  titleKey: string;
  descriptionKey: string;
  grants: readonly {
    feature: string;
    actions: readonly AdminPermissionAction[];
  }[];
  /** When set the preset cannot be applied and the key explains why. */
  unavailableReasonKey?: string;
}

/**
 * One-click permission presets for the staff permission editor.
 *
 * Presets are applied only on an explicit user click (never on load, refetch
 * or as role defaults), only set the existing per-feature flags, remain
 * editable afterwards and are saved through the normal role/features PATCH.
 * Every feature below is in featureTypes (editor) and in the backend PATCH
 * users `features` enum. "view" is always implied by any other action.
 *
 * - operations manager: runs existing shipments (creation stays merchant-only).
 *   Delete is required for returned status; contacts view/update,
 *   cancellation requests review (view+update), merchant dues settle
 *   (view+update, no delete), merchants and coupons read-only.
 * - accountant: finance reviewer. Wallet/COD ledgers view+create+update
 *   (adjustments), payments read-only history, withdraw/bank-transfer review
 *   and merchant dues view+update, statistics view. No delete anywhere.
 * - technical support: diagnostics. Read-only on shipments, merchants and
 *   cancellation requests; contacts view+update to fix sender/receiver data.
 * - warehouse keeper: warehouse lookup, inventory editing and inbound review.
 *   No pricing plans, subscriptions, staff or financial permissions.
 */
export const adminPermissionPresets: readonly IAdminPermissionPreset[] = [
  {
    id: adminPermissionPresetIds.operationsManager,
    titleKey: "PRESET_OPERATIONS_MANAGER",
    descriptionKey: "PRESET_OPERATIONS_MANAGER_DESCRIPTION",
    grants: [
      {
        feature: featureTypes.shipments,
        actions: ["view", "update", "delete"],
      },
      {
        feature: featureTypes.shipmentUsers,
        actions: ["view", "update"],
      },
      { feature: featureTypes.merchants, actions: ["view"] },
      {
        feature: featureTypes.cancelShipmentRequests,
        actions: ["view", "update"],
      },
      { feature: featureTypes.merchantDues, actions: ["view", "update"] },
      { feature: featureTypes.coupons, actions: ["view"] },
      { feature: featureTypes.shippingCompanies, actions: ["view"] },
    ],
  },
  {
    id: adminPermissionPresetIds.accountant,
    titleKey: "PRESET_ACCOUNTANT",
    descriptionKey: "PRESET_ACCOUNTANT_DESCRIPTION",
    grants: [
      { feature: featureTypes.shipments, actions: ["view"] },
      { feature: featureTypes.merchants, actions: ["view"] },
      { feature: featureTypes.shipmentUsers, actions: ["view"] },
      { feature: featureTypes.shippingCompanies, actions: ["view"] },
      {
        feature: featureTypes.transactions,
        actions: ["view", "create", "update"],
      },
      {
        feature: featureTypes.codTransactions,
        actions: ["view", "create", "update"],
      },
      { feature: featureTypes.payments, actions: ["view"] },
      { feature: featureTypes.withdrawRequests, actions: ["view", "update"] },
      { feature: featureTypes.bankTransfers, actions: ["view", "update"] },
      { feature: featureTypes.merchantDues, actions: ["view", "update"] },
      { feature: featureTypes.merchantStatistics, actions: ["view"] },
    ],
  },
  {
    id: adminPermissionPresetIds.technicalSupport,
    titleKey: "PRESET_TECHNICAL_SUPPORT",
    descriptionKey: "PRESET_TECHNICAL_SUPPORT_DESCRIPTION",
    grants: [
      { feature: featureTypes.shippingCompanies, actions: ["view"] },
      { feature: featureTypes.shipments, actions: ["view"] },
      { feature: featureTypes.shipmentUsers, actions: ["view", "update"] },
      { feature: featureTypes.merchants, actions: ["view"] },
      { feature: featureTypes.cancelShipmentRequests, actions: ["view"] },
    ],
  },
  {
    id: adminPermissionPresetIds.warehouseKeeper,
    titleKey: "PRESET_WAREHOUSE_KEEPER",
    descriptionKey: "PRESET_WAREHOUSE_KEEPER_DESCRIPTION",
    grants: [
      { feature: featureTypes.warehouses, actions: ["view"] },
      { feature: featureTypes.storageProducts, actions: ["view", "update"] },
      { feature: featureTypes.supplyRequests, actions: ["view", "update"] },
    ],
  },
];

const presetFlags = (actions: readonly AdminPermissionAction[]) => ({
  accessView: actions.length > 0,
  accessCreate: actions.includes("create"),
  accessUpdate: actions.includes("update"),
  accessDelete: actions.includes("delete"),
});

/**
 * Pure: returns the feature grants after applying a preset to the form's
 * current grants. Never mutates its input.
 * - features in the preset get exactly the preset flags (existing id/_id kept
 *   so the PATCH updates the same nested rows);
 * - editor-known features not in the preset are removed (the preset defines
 *   the role);
 * - grants for feature IDs the editor does not know (future backend features)
 *   are preserved untouched;
 * - unknown or unavailable presets return an unchanged copy.
 */
export const applyAdminPermissionPreset = (
  presetId: string,
  currentFeatures: readonly IAdminFeature[] = [],
): IAdminFeature[] => {
  const copy = currentFeatures.map((row) => ({ ...row }));
  const preset = adminPermissionPresets.find((item) => item.id === presetId);
  if (!preset || preset.unavailableReasonKey) return copy;
  const known = new Set<string>(Object.values(featureTypes));
  const granted = new Map(preset.grants.map((g) => [g.feature, g.actions]));
  const used = new Set<string>();
  const result: IAdminFeature[] = [];
  for (const row of copy) {
    if (!known.has(row.feature)) {
      result.push(row);
      continue;
    }
    const actions = granted.get(row.feature);
    if (!actions || used.has(row.feature)) continue;
    used.add(row.feature);
    result.push({ ...row, ...presetFlags(actions) });
  }
  for (const [feature, actions] of granted)
    if (!used.has(feature)) result.push({ feature, ...presetFlags(actions) });
  return result;
};

export const toFeaturesTypeTitle = (feature: string) => {
  switch (feature) {
    case featureTypes.warehouses:
      return "WAREHOUSES";
    case featureTypes.storageProducts:
      return "STORAGE_PRODUCTS";
    case featureTypes.supplyRequests:
      return "SUPPLY_REQUESTS";
    case featureTypes.shipments:
      return "SHIPMENTS";
    case featureTypes.shipmentUsers:
      return "SHIPMENT_USERS";
    case featureTypes.transactions:
      return "TRANSACTIONS";
    case featureTypes.codTransactions:
      return "COD_TRANSACTIONS";
    case featureTypes.payments:
      return "PAYMENTS";
    case featureTypes.withdrawRequests:
      return "WITHDRAW_REQUESTS";
    case featureTypes.bankTransfers:
      return "BANK_TRANSFERS";
    case featureTypes.cancelShipmentRequests:
      return "CANCEL_SHIPMENT_REQUESTS";
    case featureTypes.admins:
      return "MANAGERS";
    case featureTypes.merchants:
      return "MERCHANTS";
    case featureTypes.merchantStatistics:
      return "MERCHANT_STATISTICS";
    case featureTypes.merchantDues:
      return "MERCHANT_DUES";
    case featureTypes.coupons:
      return "COUPONS";
    case featureTypes.shippingCompanies:
      return "SHIPPING_COMPANIES";
    case featureTypes.alerts:
      return "ALERTS";
    case featureTypes.applications:
      return "APPLICATIONS";
  }
  return feature;
};
export const toFeaturesTypeComparedPath = (feature: string) => {
  switch (feature) {
    case featureTypes.shipments:
      return "shipments";
    case featureTypes.shipmentUsers:
      return "shipment-users";
    case featureTypes.transactions:
      return "wallet";
    case featureTypes.codTransactions:
      return "cod";
    case featureTypes.payments:
      return "payments";
    case featureTypes.withdrawRequests:
      return "withdraw-requests";
    case featureTypes.bankTransfers:
      return "bank-transfers";
    case featureTypes.cancelShipmentRequests:
      return "cancel-shipment-requests";
    case featureTypes.admins:
      return "admins";
    case featureTypes.merchants:
      return "merchants";
    case featureTypes.merchantStatistics:
      return "merchant-statistics";
    case featureTypes.merchantDues:
      return "merchant-dues";
    case featureTypes.coupons:
      return "coupons";
    case featureTypes.shippingCompanies:
      return "shipping-companies";
    case featureTypes.alerts:
      return "alerts";
    case featureTypes.applications:
      return "applications";
  }
  return feature;
};
export const toAdminRoleTitle = (role: string) => {
  switch (role) {
    case adminRoles.admin:
      return "ADMIN";
    case adminRoles.employee:
      return "EMPLOYEE";
  }
  return "EMPLOYEE";
};
export const toAdminRoleColor = (role: string) => {
  switch (role) {
    case adminRoles.employee:
      return "bg-status-info-bg text-status-info-fg";
    case adminRoles.admin:
      return "bg-status-success-bg text-status-success-fg";
  }
  return "bg-status-info-bg text-status-info-fg";
};

export const adminRelatedLinks = [
  {
    feature: featureTypes.shipments,
    title: "VIEW_RELATED_SHIPMENTS",
    path: (id: string) => `/shipments/all/all?updatedById=${id}`,
    available: true,
  },
  {
    feature: featureTypes.transactions,
    title: "VIEW_RELATED_TRANSACTIONS",
    path: (id: string) => `/transactions/all/wallet?createdById=${id}`,
    available: true,
  },
  {
    feature: featureTypes.codTransactions,
    title: "VIEW_RELATED_COD_TRANSACTIONS",
    path: (id: string) => `/transactions/all/cod?createdById=${id}`,
    available: true,
  },
  {
    feature: featureTypes.withdrawRequests,
    title: "VIEW_RELATED_WITHDRAW_REQUESTS",
    path: (id: string) => `/withdraw-requests/all?updatedById=${id}`,
    available: true,
  },
  {
    feature: featureTypes.bankTransfers,
    title: "VIEW_RELATED_BANK_TRANSFERS",
    path: (id: string) => `/bank-transfers/all?updatedById=${id}`,
    available: true,
  },
  {
    feature: featureTypes.cancelShipmentRequests,
    title: "VIEW_RELATED_CANCEL_SHIPMENT_REQUESTS",
    path: (id: string) => `/cancel-shipment-requests/all?updatedById=${id}`,
    available: true,
  },
];
