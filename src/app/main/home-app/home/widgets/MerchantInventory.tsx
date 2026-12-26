import { useTranslation } from "react-i18next";
import { useAppSelector } from "app/store/hooks";
import { selectUser } from "src/app/auth/user/store/userSlice";
import { tokens } from "src/brand/tokens";
import {
  MetricCard,
  OverviewSection,
  OverviewLink,
} from "app/shared-components/overview/Overview";
import { overviewCount } from "app/shared-components/overview/Utils";
import useMerchantStorageAccess from "../../../storage-subscriptions-app/hooks/useMerchantStorageAccess";
import { useGetStorageProductsQuery } from "../../../storage-app/StorageApi";
import { summarizeStoredProducts } from "../../../dashboard/wmsSummary";

export default function MerchantInventory() {
  const { active } = useMerchantStorageAccess();
  // Do not mount an inventory query or links for non-subscribers.
  return active ? <InventorySummary /> : null;
}

function InventorySummary() {
  const user = useAppSelector(selectUser),
    { t, i18n } = useTranslation("homeApp");
  const query = useGetStorageProductsQuery(
    { userId: user.id, includeEmpty: true },
    {
      refetchOnMountOrArgChange: true,
      refetchOnFocus: true,
    },
  );
  const rows = query.currentData;
  const owned =
    Array.isArray(rows) && rows.every((row) => row?.userId === user.id);
  const stock = owned ? summarizeStoredProducts(rows) : null;
  const valid = stock?.state === "ok" && stock.invalidLines === 0;
  const note =
    rows !== undefined && (!valid || !owned)
      ? t("INVENTORY_UNAVAILABLE")
      : valid && stock.units === 0
        ? t("INVENTORY_EMPTY")
        : undefined;
  return (
    <OverviewSection
      title={t("MY_INVENTORY")}
      subtitle={t("INVENTORY_SCOPE")}
      testId="merchant-inventory"
      action={
        <OverviewLink to="/storage/products">
          {t("OPEN_INVENTORY")}
        </OverviewLink>
      }
    >
      <div className="ov-grid-equal">
        <MetricCard
          title={t("IN_STOCK_PRODUCTS")}
          value={overviewCount(
            valid ? stock.stockedLines : null,
            i18n.language,
          )}
          icon="inventory_2"
          accent={tokens.color.chart[1]}
          scope={t("IN_STOCK_PRODUCTS_SCOPE")}
          query={query}
          note={note}
          testId="merchant-inventory-products"
        />
        <MetricCard
          title={t("AVAILABLE_UNITS")}
          value={overviewCount(valid ? stock.units : null, i18n.language)}
          icon="warehouse"
          accent={tokens.color.chart[4]}
          scope={t("INVENTORY_SCOPE")}
          query={query}
          note={note}
          testId="merchant-inventory-units"
        />
      </div>
      <div className="mt-16">
        <OverviewLink to="/storage/supply-requests">
          {t("OPEN_SUPPLY_REQUESTS")}
        </OverviewLink>
      </div>
    </OverviewSection>
  );
}
