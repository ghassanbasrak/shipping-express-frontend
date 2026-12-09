import { useTranslation } from "react-i18next";
import {
  OverviewSection,
  OverviewEmpty,
} from "app/shared-components/overview/Overview";
import { overviewCount } from "app/shared-components/overview/Utils";
import { useGetDashboardActivityQuery } from "../../DashboardApi";
import { dashboardScopeLabel, toDashboardPeriodTitle } from "../../Utils";
import {
  mapDashboardActivity,
  type DashboardActivityKey,
} from "../../responseMappers";
const items: [DashboardActivityKey, string][] = [
  ["new_orders", "ORDERS_RECEIVED"],
  ["shipments_sent", "SHIPMENTS_DISPATCHED"],
  ["deliveries_completed", "DELIVERIES_COMPLETED"],
  ["new_merchants", "NEW_MERCHANTS"],
];
export default function ActivityPanel({ period }: { period: string }) {
  // The recent-activity endpoint documents only `time_filter`; no carrier scope.
  const { t, i18n } = useTranslation("dashboard"),
    query = useGetDashboardActivityQuery(
      { time_filter: period },
      { refetchOnMountOrArgChange: true },
    ),
    data =
      query.currentData === undefined
        ? null
        : mapDashboardActivity(query.currentData);
  return (
    <OverviewSection
      title={t("RECENT_ACTIVITY")}
      subtitle={dashboardScopeLabel(
        t("SCOPE_OPERATIONS"),
        t(toDashboardPeriodTitle(data?.timeFilter || period)),
        t("ALL_CARRIERS"),
      )}
      query={query}
      testId="dashboard-activity"
    >
      {data?.state === "unexpected" ? (
        <OverviewEmpty tone="warning">{t("UNEXPECTED_RESPONSE")}</OverviewEmpty>
      ) : (
        <div className="ov-activity">
          {items.map(([key, title]) => (
            <div key={key} className="ov-activity-item">
              <strong>{overviewCount(data?.values[key], i18n.language)}</strong>
              <span>{t(title)}</span>
            </div>
          ))}
        </div>
      )}
    </OverviewSection>
  );
}
