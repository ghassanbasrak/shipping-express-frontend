import ShipmentDocuments from "../shared-components/ShipmentDocuments";
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Navigate, useLocation, useParams } from "react-router-dom";
import { Alert, Button } from "@mui/material";
import { useTranslation } from "react-i18next";
import CustomTable from "app/shared-components/custom-table/CustomTable";
import { useAppDispatch, useAppSelector } from "app/store/hooks";
import { selectUser } from "src/app/auth/user/store/userSlice";
import { FetchStatus } from "src/app/main/utils/dataStatus";
import {
  GetShipmentsApiArg,
  useGetShipmentsQuery,
  useLazyGetShipmentsQuery,
  useLazyGetShipmentLabelQuery,
  useLazyGetShipmentQuery,
} from "../ShipmentsApi";
import {
  canViewShipments,
  canUpdateShipment,
  canSettleShipment,
  shipmentErrorMessage,
} from "../Utils";
import {
  selectShipmentsFilters,
  newShipmentsInstance,
  resetShipments,
  setShipmentsPage,
  setShipmentsPageSize,
} from "../store/shipmentsSlice";
import shipmentFields, {
  toShipmentTableRow,
  type ShipmentDocumentMode,
} from "../shared-components/ShipmentFields";
import {
  ShipmentOperationDialog,
  ShipmentOperation,
} from "../shared-components/ShipmentOperations";
import IShipment from "../models/IShipment";
import {
  downloadShipmentBlob,
  mergeShipmentLabels,
} from "../shared-components/documents";
import ShipmentsSummaryAnalytics from "./ShipmentsSummaryAnalytics";
export default function ShipmentsTable({
  fixedUserId,
}: { fixedUserId?: string } = {}) {
  const { t } = useTranslation("shipmentsApp"),
    dispatch = useAppDispatch(),
    user = useAppSelector(selectUser),
    location = useLocation(),
    { shippingCompanyId = "all", shippingType = "all" } = useParams(),
    filters = useSelector(selectShipmentsFilters) as GetShipmentsApiArg & {
      viewType: string;
    },
    [ready, setReady] = useState(""),
    [error, setError] = useState(""),
    [operation, setOperation] = useState<{
      rows: IShipment[];
      operation: ShipmentOperation;
    }>();
  const [document, setDocument] = useState<{
    row: IShipment;
    mode: ShipmentDocumentMode;
  }>();
  const [refreshAttempts, setRefreshAttempts] = useState(0);
  const [createdVisible, setCreatedVisible] = useState(false);
  const creation = location.state as {
    shipmentCreated?: boolean;
    createdShipmentIds?: string[];
  } | null;
  const key = `${shippingCompanyId}/${shippingType}/${user.id}/${user.role}/${location.search}/${fixedUserId || ""}`,
    allowed = canViewShipments(user);
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    dispatch(
      newShipmentsInstance({
        merchantIdFilter: fixedUserId || "",
        shippingCompanyIdFilter: shippingCompanyId,
        shippingTypeFilter: shippingType,
        statusFilters: params.getAll("status"),
        isReturnedFilter: params.get("isReturned") || "all",
        updatedByIdFilter:
          user.role === "admin" ? params.get("updatedById") || "" : "",
      }),
    );
    setReady(key);
    setDocument(undefined);
    setOperation(undefined);
  }, [dispatch, key]);
  useEffect(
    () => () => {
      dispatch(resetShipments(null));
    },
    [dispatch],
  );
  const scoped = {
      ...filters,
      merchantIdFilter:
        user.role === "user" ? "" : fixedUserId || filters.merchantIdFilter,
      updatedByIdFilter: user.role === "admin" ? filters.updatedByIdFilter : "",
      paymentStatusFilter:
        user.role === "user" ? [] : filters.paymentStatusFilter,
      closedInvoiceFilter:
        user.role === "user" ? "all" : filters.closedInvoiceFilter,
    },
    datesValid =
      !filters.dateFromFilter ||
      !filters.dateToFilter ||
      new Date(filters.dateFromFilter) <= new Date(filters.dateToFilter);
  const { data, currentData, isFetching, isError, refetch } =
      useGetShipmentsQuery(scoped, {
        skip:
          !allowed ||
          ready !== key ||
          !datesValid ||
          filters.viewType === "chart",
        refetchOnMountOrArgChange: true,
      }),
    [getAll] = useLazyGetShipmentsQuery(),
    [getLabel] = useLazyGetShipmentLabelQuery(),
    [getShipment] = useLazyGetShipmentQuery();
  const waitingForCreated =
    creation?.shipmentCreated &&
    !createdVisible &&
    (!creation.createdShipmentIds?.length ||
      creation.createdShipmentIds.some(
        (id) => !currentData?.results.some((row) => row.id === id),
      ));
  useEffect(() => {
    if (creation?.createdShipmentIds?.length && !waitingForCreated)
      setCreatedVisible(true);
  }, [creation, waitingForCreated]);
  // Booking may finish before the list read is current. Retry reads only, never the booking.
  useEffect(() => {
    if (
      !waitingForCreated ||
      !allowed ||
      ready !== key ||
      isFetching ||
      !datesValid ||
      filters.viewType === "chart" ||
      refreshAttempts >= 3
    )
      return;
    const timer = setTimeout(() => {
      setRefreshAttempts((attempts) => attempts + 1);
      void refetch();
    }, 2000);
    return () => clearTimeout(timer);
  }, [
    waitingForCreated,
    allowed,
    ready,
    key,
    isFetching,
    datesValid,
    filters.viewType,
    refreshAttempts,
    refetch,
  ]);
  useEffect(() => {
    if (
      currentData &&
      !isFetching &&
      filters.page >
        Math.max(0, Math.ceil(currentData.total / filters.pageSize) - 1)
    )
      dispatch(
        setShipmentsPage(
          Math.max(0, Math.ceil(currentData.total / filters.pageSize) - 1),
        ),
      );
  }, [currentData, isFetching, filters.page, filters.pageSize, dispatch]);
  const fields = shipmentFields(t, user, shippingCompanyId, shippingType, {
    onDocument: (row, mode) => setDocument({ row: structuredClone(row), mode }),
    onOperation: (row, operation) =>
      setOperation({ rows: [structuredClone(row)], operation }),
  });
  async function labels(rows: IShipment[]) {
    setError("");
    try {
      const urls: string[] = [];
      for (const row of rows.filter((item) => !!item.trackingNumber)) {
        let url = row.labelUrl;
        if (!url) {
          url = (
            await getLabel({
              shipmentId: row.id,
              trackingNumber: row.trackingNumber,
            }).unwrap()
          ).labelUrl;
          if (!url) url = (await getShipment(row.id).unwrap()).labelUrl;
        }
        if (!url)
          throw new Error(`${row.trackingNumber}: ${t("LABEL_NOT_READY")}`);
        urls.push(url);
      }
      downloadShipmentBlob(
        await mergeShipmentLabels(urls),
        "Ashamco Express Waybills.pdf",
      );
    } catch (e) {
      setError(shipmentErrorMessage(e, t("DOCUMENT_ERROR")));
    }
  }
  if (!allowed) return <Navigate to="/home" replace />;
  if (filters.viewType === "chart")
    return <ShipmentsSummaryAnalytics userId={scoped.merchantIdFilter} />;
  return (
    <div className="w-full flex flex-col h-full" data-testid="shipments-table">
      {waitingForCreated && refreshAttempts >= 3 && !isFetching && !isError && (
        <Alert
          severity="info"
          action={<Button onClick={() => refetch()}>{t("RETRY")}</Button>}
        >
          {t("NEW_SHIPMENT_LIST_PENDING")}
        </Alert>
      )}
      {isError && (
        <Alert
          severity="error"
          action={<Button onClick={() => refetch()}>{t("RETRY")}</Button>}
        >
          {t("LOAD_ERROR")}
        </Alert>
      )}
      {error && (
        <Alert severity="error" onClose={() => setError("")}>
          {error}
        </Alert>
      )}
      {!datesValid && <Alert severity="error">{t("INVALID_DATE_RANGE")}</Alert>}
      <CustomTable
        fields={fields}
        data={
          ready === key && datesValid
            ? (data?.results || []).map((row) => toShipmentTableRow(row, user))
            : []
        }
        total={data?.total || 0}
        page={filters.page}
        pageSize={filters.pageSize}
        status={
          isError
            ? FetchStatus.error
            : isFetching || ready !== key
              ? FetchStatus.loading
              : FetchStatus.done
        }
        error={isError ? t("LOAD_ERROR") : undefined}
        noDataMessage={t("NO_SHIPMENTS")}
        autoRowHeight
        estimatedRowHeight={150}
        checkboxSelection
        exportedFileName="Ashamco Express Shipments"
        onChangePagination={({ page, pageSize }) =>
          pageSize !== filters.pageSize
            ? dispatch(setShipmentsPageSize(pageSize))
            : dispatch(setShipmentsPage(page))
        }
        tableToolbarSelectionExportAllButton={
          user.role !== "user" && datesValid && ready === key
        }
        tableToolbarSelectionExportAllButtonProps={{
          onClick: async () => ({
            data: (
              await getAll({ ...scoped, page: 0, pageSize: 50000 }).unwrap()
            ).results,
            fields,
          }),
          footer: { sumField: "shipmentPrice.total", sumLabel: t("TOTAL") },
        }}
        tableToolbarSelectionButton
        tableToolbarSelectionButtonProps={{
          label: t("VIEW_SELECTED_SHIPMENTS_WAYBILL"),
          onClick: (rows) => {
            void labels(rows);
          },
          conditions: [{ id: "trackingNumber" }],
        }}
        tableToolbarSelectionButton1={canUpdateShipment(user)}
        tableToolbarSelectionButton1Props={{
          label: t("SETTLEMENT_SELECTED_MERCHANT_DUES"),
          onClick: (rows) =>
            setOperation({
              rows: structuredClone(
                rows.filter((row) => canSettleShipment(user, row)),
              ),
              operation: "settle",
            }),
          conditions: [
            { id: "isCod", equalsTo: true },
            { id: "status", notEqualsTo: "returned" },
            { id: "shipmentCod.codStatus", equalsTo: "pending" },
          ],
        }}
        tableToolbarSelectionButton2={canUpdateShipment(user)}
        tableToolbarSelectionButton2Props={{
          label: t("CONVERT_TO_DELIVEREDS"),
          onClick: (rows) =>
            setOperation({
              rows: structuredClone(rows),
              operation: "delivered",
            }),
          conditions: [
            { id: "isCod", equalsTo: false },
            { id: "status", notEqualsTo: "delivered" },
          ],
        }}
        highlighter={(row) =>
          row.returnedFromShipmentId || row.orderReturned ? "error" : undefined
        }
      />
      {document && (
        <ShipmentDocuments
          key={document.row.id + document.mode}
          row={document.row}
          initialMode={document.mode}
          onClose={() => setDocument(undefined)}
        />
      )}
      {operation && (
        <ShipmentOperationDialog
          {...operation}
          onClose={() => setOperation(undefined)}
        />
      )}
    </div>
  );
}
