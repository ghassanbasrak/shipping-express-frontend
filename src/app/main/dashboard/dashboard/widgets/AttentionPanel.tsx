import { tokens } from "src/brand/tokens";
import { useTranslation } from "react-i18next";
import { useAppSelector } from "app/store/hooks";
import { selectUser } from "src/app/auth/user/store/userSlice";
import { hasOperationPermission } from "src/app/auth/permissions";
import {
  OverviewSection,
  OverviewLink,
  OverviewEmpty,
} from "app/shared-components/overview/Overview";
import { overviewCount } from "app/shared-components/overview/Utils";
import { useGetKycRequestsQuery } from "src/app/main/kyc-app/KycApi";
import { canViewKycRequests, kycStatus } from "src/app/main/kyc-app/Utils";
import {
  type DashboardAlerts,
  useGetDashboardAlertsQuery,
} from "../../DashboardApi";
import { dashboardScopeLabel, toDashboardPeriodTitle } from "../../Utils";
import {
  mapDashboardAlerts,
  type DashboardAlertKey,
} from "../../responseMappers";

type Severity = "critical" | "warning" | "clear" | "unavailable";

const severityOf = (key: DashboardAlertKey, count: number | null): Severity =>
  count === null
    ? "unavailable"
    : count === 0
      ? "clear"
      : key === "urgent_support_tickets"
        ? "critical"
        : "warning";

const severityColor: Record<Severity, string> = {
  critical: tokens.color.solid.error,
  warning: tokens.color.solid.warning,
  clear: tokens.color.solid.success,
  unavailable: tokens.color.solid.muted,
};
const severityTitle: Record<Severity, string> = {
  critical: "SEVERITY_CRITICAL",
  warning: "SEVERITY_WARNING",
  clear: "SEVERITY_CLEAR",
  unavailable: "SEVERITY_UNAVAILABLE",
};

export default function AttentionPanel({ period }: { period: string }) {
  const { t, i18n } = useTranslation("dashboard"),
    user = useAppSelector(selectUser),
    // The alerts endpoint documents only `period`; there is no carrier filter.
    query = useGetDashboardAlertsQuery(
      { period },
      { refetchOnMountOrArgChange: true },
    ),
    alerts =
      query.currentData === undefined
        ? null
        : mapDashboardAlerts(query.currentData),
    // Pending KYC requests come from the requests list (status filter, one row,
    // total only). They are not period-scoped. Administrator-only, like review.
    canReviewKyc = canViewKycRequests(user),
    kycPending = useGetKycRequestsQuery(
      { page: 0, pageSize: 1, statusFilter: kycStatus.pending },
      { skip: !canReviewKyc, refetchOnMountOrArgChange: true },
    ),
    kycPendingCount =
      typeof kycPending.currentData?.total === "number"
        ? kycPending.currentData.total
        : null,
    // Use server-returned period bounds so the drilldown matches the alert count.
    rawAlerts =
      query.currentData &&
      ("data" in query.currentData
        ? query.currentData.data
        : query.currentData),
    delayFilters = (rawAlerts as DashboardAlerts | undefined)
      ?.delayedShipmentsFilter,
    delaySearch = new URLSearchParams({
      isDelayed: "true",
      ...(delayFilters?.dateFrom ? { dateFrom: delayFilters.dateFrom } : {}),
      ...(delayFilters?.dateTo ? { dateTo: delayFilters.dateTo } : {}),
    }).toString(),
    items: {
      key: DashboardAlertKey;
      title: string;
      to?: string;
      linkTitle?: string;
      hint?: string;
      count?: number | null;
    }[] = [
      {
        key: "urgent_support_tickets",
        title: "URGENT_SUPPORT",
        hint: "SUPPORT_NO_WORKSPACE",
      },
      {
        key: "shipments_delayed",
        title: "DELAYED_SHIPMENTS",
        to: hasOperationPermission("shipments", "view", user)
          ? `/shipments/all/all?${delaySearch}`
          : undefined,
        linkTitle: "OPEN_SHIPMENTS",
      },
      {
        key: "pending_payments",
        title: "PENDING_PAYMENTS",
        to: hasOperationPermission("payments", "view", user)
          ? "/payments/all"
          : undefined,
        linkTitle: "OPEN_PAYMENTS",
      },
      // The alerts response does not document this key: use it only if sent,
      // otherwise the pending KYC requests (administrators).
      ...((alerts && alerts.values.merchants_need_approval !== null) ||
      canReviewKyc
        ? [
            {
              key: "merchants_need_approval" as const,
              title: "MERCHANTS_AWAITING_APPROVAL",
              to: canReviewKyc
                ? `/kyc-requests/all?status=${kycStatus.pending}`
                : undefined,
              linkTitle: "OPEN_KYC_REQUESTS",
              hint: "KYC_PENDING_ALL_PERIODS",
              count: alerts?.values.merchants_need_approval ?? kycPendingCount,
            },
          ]
        : []),
    ];
  return (
    <OverviewSection
      title={t("NEEDS_ATTENTION")}
      subtitle={dashboardScopeLabel(
        t("SCOPE_OPERATIONS"),
        t(toDashboardPeriodTitle(period)),
        t("ALL_CARRIERS"),
      )}
      query={query}
      testId="dashboard-attention"
    >
      {alerts?.state === "unexpected" ? (
        <OverviewEmpty tone="warning">{t("UNEXPECTED_RESPONSE")}</OverviewEmpty>
      ) : (
        items.map(({ key, title, to, linkTitle, hint, count: given }) => {
          const count =
              given !== undefined ? given : alerts?.values[key] ?? null,
            severity = severityOf(key, count),
            color = severityColor[severity];
          return (
            <div
              className="ov-attention-row"
              key={key}
              data-testid={`attention-row-${key}`}
              data-severity={severity}
            >
              <span className="ov-attention-label">
                <span className="ov-dot" style={{ background: color }} />
                <span>
                  <span>{t(title)}</span>
                  {hint && <small>{t(hint)}</small>}
                </span>
              </span>
              <span className="ov-attention-actions">
                <span className="ov-attention-status" style={{ color }}>
                  {t(severityTitle[severity])}
                </span>
                {to && count !== null && count > 0 && (
                  <OverviewLink to={to}>{t(linkTitle || "VIEW")}</OverviewLink>
                )}
                <strong data-testid={`attention-${key}`}>
                  {overviewCount(count, i18n.language)}
                </strong>
              </span>
            </div>
          );
        })
      )}
      <p className="ov-subtle-note">{t("ATTENTION_HINT")}</p>
    </OverviewSection>
  );
}
