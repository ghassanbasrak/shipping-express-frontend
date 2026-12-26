import { tokens } from "src/brand/tokens";
import { useTranslation } from "react-i18next";
import { useAppSelector } from "app/store/hooks";
import { selectUser } from "src/app/auth/user/store/userSlice";
import {
  OverviewSection,
  MetricCard,
  OverviewLink,
} from "app/shared-components/overview/Overview";
import { overviewCount } from "app/shared-components/overview/Utils";
import {
  useGetStorageProductsQuery,
  useGetSupplyRequestsQuery,
} from "../../../storage-app/StorageApi";
import { storageEnabled } from "../../../storage-app/storageConfig";
import {
  summarizeStoredProducts,
  summarizeSupplyRequests,
} from "../../wmsSummary";

/**
 * Admin-only warehouse summary. Gating happens before any query is mounted:
 * the inner component owns the hooks and is rendered only for administrators
 * (warehouse employees use their separate permission-scoped workspace).
 */
export default function WmsSummary() {
  const user = useAppSelector(selectUser);
  return storageEnabled && user?.role === "admin" ? (
    <WmsSummaryContent userId={user.id} />
  ) : null;
}

function WmsSummaryContent({ userId }: { userId: string }) {
  const { t, i18n } = useTranslation("dashboard"),
    // Same arguments as the storage lists so the cache entries are shared.
    supplies = useGetSupplyRequestsQuery(
      { admin: true, userId },
      { refetchOnMountOrArgChange: true },
    ),
    products = useGetStorageProductsQuery(
      { admin: true, userId, includeEmpty: true },
      { refetchOnMountOrArgChange: true },
    ),
    supply =
      supplies.currentData === undefined
        ? null
        : summarizeSupplyRequests(supplies.currentData),
    stock =
      products.currentData === undefined
        ? null
        : summarizeStoredProducts(products.currentData),
    supplyNote =
      supply?.state === "unexpected"
        ? t("UNEXPECTED_RESPONSE")
        : supply?.state === "ok" && supply.unknownStatus > 0
          ? t("WMS_UNKNOWN_STATUSES", { count: supply.unknownStatus })
          : supply?.state === "ok" && supply.total === 0
            ? t("WMS_NO_SUPPLY_REQUESTS")
            : supply?.state === "ok" && supply.pending === 0
              ? t("WMS_NO_PENDING")
              : undefined,
    stockNote =
      stock?.state === "unexpected"
        ? t("UNEXPECTED_RESPONSE")
        : stock?.state === "ok" && stock.lines === 0
          ? t("WMS_NO_STOCK")
          : stock?.state === "ok" && stock.invalidLines > 0
            ? t("WMS_INVALID_QUANTITIES", { count: stock.invalidLines })
            : stock?.state === "ok"
              ? t("WMS_STOCK_LINES", {
                  count: stock.lines,
                })
              : undefined;
  return (
    <OverviewSection
      title={t("WMS_SUMMARY")}
      subtitle={t("WMS_SCOPE")}
      testId="dashboard-wms"
    >
      <div className="ov-grid-equal">
        <div>
          <MetricCard
            title={t("WMS_PENDING_INBOUND")}
            value={overviewCount(
              supply?.state === "ok" && !supply.unknownStatus
                ? supply.pending
                : null,
              i18n.language,
            )}
            icon="inventory_2"
            accent={tokens.color.chart[1]}
            scope={t("WMS_SUPPLY_SCOPE")}
            query={supplies}
            note={supplyNote}
            testId="metric-wms-pending-inbound"
          />
          <div className="mt-12">
            <OverviewLink to="/storage/supply-requests">
              {t("WMS_OPEN_SUPPLIES")}
            </OverviewLink>
          </div>
        </div>
        <div>
          <MetricCard
            title={t("WMS_STOCKED_ITEMS")}
            value={overviewCount(
              stock?.state === "ok" && !stock.invalidLines ? stock.units : null,
              i18n.language,
            )}
            icon="inventory_2"
            accent={tokens.color.chart[4]}
            scope={t("WMS_STOCK_SCOPE")}
            query={products}
            note={stockNote}
            testId="metric-wms-stocked-items"
          />
          <div className="mt-12">
            <OverviewLink to="/storage/products">
              {t("WMS_OPEN_PRODUCTS")}
            </OverviewLink>
          </div>
        </div>
      </div>
    </OverviewSection>
  );
}
