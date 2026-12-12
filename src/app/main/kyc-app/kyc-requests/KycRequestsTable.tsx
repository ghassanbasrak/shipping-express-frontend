import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Alert, Button, Dialog, useTheme } from "@mui/material";
import { Navigate, useParams, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import CustomTable from "app/shared-components/custom-table/CustomTable";
import {
  TableDataTypes,
  TableFieldProps,
} from "app/shared-components/custom-table/Utils";
import { useAppDispatch, useAppSelector } from "app/store/hooks";
import { selectUser } from "src/app/auth/user/store/userSlice";
import { FetchStatus } from "src/app/main/utils/dataStatus";
import IKycRequest from "../models/IKycRequest";
import { GetKycRequestsApiArg, useGetKycRequestsQuery } from "../KycApi";
import {
  canReviewKyc,
  canViewKycRequests,
  canViewMerchantProfile,
  kycStatus,
  toKycStatusColor,
  toKycStatusFilter,
  toKycStatusTitle,
  toKycUserTypeTitle,
} from "../Utils";
import {
  newKycInstance,
  resetKyc,
  selectKycFilters,
  setKycPage,
  setKycPageSize,
} from "../store/kycSlice";
import KycDecisionDialog from "./KycDecisionDialog";
import KycDocumentsDialog from "./KycDocumentsDialog";

export default function KycRequestsTable() {
  const { t } = useTranslation("kycApp"),
    dispatch = useAppDispatch(),
    user = useAppSelector(selectUser),
    { userId = "all" } = useParams(),
    [searchParams] = useSearchParams(),
    // Deep links (Needs Attention) may open the list pre-filtered; unknown values are ignored.
    initialStatus = toKycStatusFilter(searchParams.get("status")),
    direction = useTheme().direction;
  const routeKey = `${userId}/${user.role}`;
  const filters = useSelector(selectKycFilters) as GetKycRequestsApiArg;
  const [ready, setReady] = useState<string>();
  const [decision, setDecision] = useState<{
    id: string;
    userId?: string;
    status: string;
    next: "approved" | "rejected";
  }>();
  const [documents, setDocuments] = useState<IKycRequest>();
  const canView = canViewKycRequests(user);
  useEffect(() => {
    dispatch(
      newKycInstance({ userIdFilter: userId, statusFilter: initialStatus }),
    );
    setReady(routeKey);
    setDecision(undefined);
    setDocuments(undefined);
  }, [dispatch, routeKey]);
  useEffect(
    () => () => {
      dispatch(resetKyc(null));
    },
    [dispatch],
  );
  const { data, currentData, isFetching, isError, refetch } =
    useGetKycRequestsQuery(filters, {
      skip: !canView || ready !== routeKey,
      refetchOnMountOrArgChange: true,
    });
  useEffect(() => {
    if (
      currentData &&
      !isFetching &&
      filters.page > 0 &&
      filters.page >
        Math.max(0, Math.ceil(currentData.total / filters.pageSize) - 1)
    )
      dispatch(
        setKycPage(
          Math.max(0, Math.ceil(currentData.total / filters.pageSize) - 1),
        ),
      );
  }, [currentData, isFetching, filters.page, filters.pageSize, dispatch]);
  function review(row: IKycRequest, next: "approved" | "rejected") {
    if (!canReviewKyc(user, row.status)) return;
    setDecision({
      id: row.id || row._id,
      userId: row.userId || row.user?.id,
      status: row.status,
      next,
    });
  }
  const fields: TableFieldProps<IKycRequest>[] = [
    {
      id: "user.firstName",
      link: canViewMerchantProfile(user),
      linkGetter: (row) =>
        row.userId || row.user?.id
          ? `/merchants/${encodeURIComponent(row.userId || row.user?.id)}/view`
          : "/merchants",
      label: t("MERCHANT"),
      type: TableDataTypes.normal,
      valueGetter: (row: IKycRequest) =>
        `${row.user?.firstName || ""} ${row.user?.lastName || ""}`,
      flex: 1.1,
      minWidth: 110,
    },
    {
      id: "userType",
      label: t("ACCOUNT_TYPE"),
      type: TableDataTypes.normal,
      valueGetter: (row: IKycRequest) =>
        row.userType ? t(toKycUserTypeTitle(row.userType)) : "",
      flex: 0.7,
      minWidth: 70,
    },
    {
      id: "status",
      label: t("STATUS"),
      type: TableDataTypes.normal,
      chip: true,
      toChipTitle: (value) => t(toKycStatusTitle(value)),
      toChipColor: toKycStatusColor,
      flex: 0.7,
      minWidth: 70,
    },
    {
      id: "crNumber",
      label: t("CR_NUMBER"),
      type: TableDataTypes.normal,
      flex: 0.9,
      minWidth: 90,
    },
    {
      id: "taxNumber",
      label: t("TAX_NUMBER"),
      type: TableDataTypes.normal,
      flex: 0.9,
      minWidth: 90,
    },
    {
      id: "notes",
      label: t("NOTES"),
      type: TableDataTypes.normal,
      flex: 1.2,
      minWidth: 120,
    },
    {
      id: "updatedBy.firstName",
      label: t("UPDATED_BY"),
      type: TableDataTypes.normal,
      valueGetter: (row: IKycRequest) =>
        `${row.updatedBy?.firstName || ""} ${row.updatedBy?.lastName || ""}`,
      flex: 1,
      minWidth: 100,
    },
    {
      id: "createdAt",
      label: t("CREATED_AT"),
      type: TableDataTypes.date,
      flex: 0.7,
      minWidth: 70,
    },
    {
      id: "updatedAt",
      label: t("UPDATED_AT"),
      type: TableDataTypes.date,
      flex: 0.7,
      minWidth: 70,
    },
    {
      id: "actions",
      label: t("ACTIONS"),
      type: TableDataTypes.actions,
      flex: 1.3,
      minWidth: 130,
      // A pending row has three inline buttons; wrap them instead of clipping
      // them in the narrow column (direction-safe: gap, not space-x).
      className: "w-full flex flex-wrap items-center justify-end gap-8 py-8",
      actions: [
        {
          title: t("REFUSE"),
          color: "error" as const,
          onActionClick: (row: IKycRequest) => review(row, "rejected"),
          conditions: [{ id: "status", equalsTo: kycStatus.pending }],
        },
        {
          title: t("ACCEPT"),
          color: "success" as const,
          onActionClick: (row: IKycRequest) => review(row, "approved"),
          conditions: [{ id: "status", equalsTo: kycStatus.pending }],
        },
        {
          title: t("VIEW_DOCUMENTS"),
          color: "primary",
          keepOnView: true,
          onActionClick: (row: IKycRequest) => setDocuments(row),
        },
      ],
    },
  ];
  if (!canView) return <Navigate to="/home" replace />;
  return (
    <div
      className="w-full flex flex-col h-full"
      data-testid="kyc-requests-table"
    >
      {isError && (
        <Alert
          severity="error"
          action={<Button onClick={() => refetch()}>{t("RETRY")}</Button>}
        >
          {t("LOAD_ERROR")}
        </Alert>
      )}
      <CustomTable<IKycRequest>
        fields={fields}
        data={data?.results || []}
        total={data?.total || 0}
        page={filters.page}
        pageSize={filters.pageSize}
        status={
          isError
            ? FetchStatus.error
            : ready !== routeKey || isFetching
              ? FetchStatus.loading
              : FetchStatus.done
        }
        error={isError ? t("LOAD_ERROR") : undefined}
        noDataMessage={t("NO_KYC_REQUESTS")}
        autoRowHeight
        estimatedRowHeight={110}
        // Keep review actions on screen while the wide table scrolls on phones.
        // The grid is read once at mount, so the key remounts it on a language switch.
        key={direction}
        // initialState={{
        //   pinnedColumns:
        //     direction === "rtl"
        //       ? { left: ["actions"] }
        //       : { right: ["actions"] },
        // }}
        onChangePagination={({ page, pageSize }) => {
          if (pageSize !== filters.pageSize) dispatch(setKycPageSize(pageSize));
          else dispatch(setKycPage(page));
        }}
      />
      <Dialog
        open={Boolean(decision)}
        fullWidth
        maxWidth="sm"
        aria-labelledby="kyc-decision-title"
      >
        {decision && (
          <KycDecisionDialog
            {...decision}
            status={
              data?.results.find((row) => (row.id || row._id) === decision.id)
                ?.status ?? decision.status
            }
            onClose={() => setDecision(undefined)}
          />
        )}
      </Dialog>
      <Dialog
        open={Boolean(documents)}
        fullWidth
        maxWidth="sm"
        aria-labelledby="kyc-documents-title"
        onClose={() => setDocuments(undefined)}
      >
        {documents && (
          <KycDocumentsDialog
            request={documents}
            onClose={() => setDocuments(undefined)}
          />
        )}
      </Dialog>
    </div>
  );
}
