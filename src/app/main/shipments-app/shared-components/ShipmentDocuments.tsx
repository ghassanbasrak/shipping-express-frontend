import { lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  LinearProgress,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import { useTranslation } from "react-i18next";
import {
  PrintOutlined,
  OpenInNewOutlined,
  ReceiptLongOutlined,
  ImageOutlined,
} from "@mui/icons-material";
import { useAppSelector } from "app/store/hooks";
import { selectUser } from "src/app/auth/user/store/userSlice";
import Currency from "src/app/main/utils/currencyFormatter";
import formatDate from "src/app/main/utils/dateFormatter";
import { useLazyGetShipmentWaybillQuery } from "../ShipmentsApi";
import IShipment from "../models/IShipment";
import { decompressShipment } from "../Utils";
import {
  shipmentDocumentErrorMessage,
  downloadShipmentBlob,
  downloadShipmentInvoice,
  shipmentDocumentBlob,
} from "./documents";
const PDFViewer = lazy(() => import("src/app/shared-components/PDFViewer"));
export default function ShipmentDocuments({
  row,
  initialMode,
  onClose,
  buttonVariant = "text",
}: {
  row: IShipment;
  initialMode?: "label" | "invoice" | "image";
  onClose?: () => void;
  buttonVariant?: "text" | "outlined" | "contained";
}) {
  const { t } = useTranslation("shipmentsApp"),
    user = useAppSelector(selectUser),
    [mode, setMode] = useState(""),
    [url, setUrl] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [previewFailed, setPreviewFailed] = useState(false),
    invoice = useRef<HTMLDivElement>(null);
  const [getWaybill] = useLazyGetShipmentWaybillQuery();
  const previewObjectUrl = useRef<string>();
  const waybillBlob = useRef<Blob>();
  const generation = useRef(0);
  useEffect(
    () => () => {
      generation.current += 1;
      if (previewObjectUrl.current)
        URL.revokeObjectURL(previewObjectUrl.current);
    },
    [],
  );
  async function open(kind: string, refresh = false) {
    const request = ++generation.current;
    setError("");
    setUrl("");
    setPreviewFailed(false);
    setMode(kind);
    setBusy(true);
    try {
      if (previewObjectUrl.current)
        URL.revokeObjectURL(previewObjectUrl.current);
      previewObjectUrl.current = undefined;
      waybillBlob.current = undefined;
      let value = kind === "image" ? row.imageUrl : row.invoiceUrl;
      if (kind === "label") {
        value = row.labelUrl || row.originalLabelUrl;
        if (!value || refresh) {
          const blob = await getWaybill(row.id, false).unwrap();
          if (request !== generation.current) return;
          waybillBlob.current = blob;
          value = URL.createObjectURL(blob);
          previewObjectUrl.current = value;
        }
      }
      setUrl(value || "");
    } catch (e) {
      if (request === generation.current)
        setError(await shipmentDocumentErrorMessage(e, t("DOCUMENT_ERROR")));
    } finally {
      if (request === generation.current) setBusy(false);
    }
  }
  useEffect(() => {
    if (initialMode) void open(initialMode);
  }, [row.id, initialMode]);
  function close() {
    if (busy) return;
    generation.current += 1;
    if (previewObjectUrl.current) URL.revokeObjectURL(previewObjectUrl.current);
    previewObjectUrl.current = undefined;
    setMode("");
    onClose?.();
  }
  async function download() {
    setBusy(true);
    setError("");
    try {
      if (mode === "invoice" && !url) {
        if (!invoice.current) throw new Error(t("DOCUMENT_ERROR"));
        await downloadShipmentInvoice(
          invoice.current,
          `Invoice-${row.trackingNumber}`,
        );
      } else {
        const blob =
          mode === "label" && waybillBlob.current
            ? waybillBlob.current
            : await shipmentDocumentBlob(url);
        downloadShipmentBlob(
          blob,
          `${mode}-${row.trackingNumber}.${blob.type.startsWith("image/") ? "png" : "pdf"}`,
        );
      }
    } catch (e) {
      setError(await shipmentDocumentErrorMessage(e, t("DOCUMENT_ERROR")));
    } finally {
      setBusy(false);
    }
  }
  function previewError() {
    if (
      mode === "label" &&
      url === row.labelUrl &&
      row.originalLabelUrl &&
      row.originalLabelUrl !== url
    ) {
      setUrl(row.originalLabelUrl);
      waybillBlob.current = undefined;
    } else setPreviewFailed(true);
  }
  const value = decompressShipment(row),
    products = value.products || [];
  const buttonClassName =
    buttonVariant !== "text"
      ? "min-h-44 rounded-8 px-12 text-13 shadow-none"
      : undefined;
  return (
    <>
      {!initialMode && (
        <div className="flex flex-wrap gap-8">
          {!!row.trackingNumber &&
            (user.role !== "user" || row.status !== "failed") && (
              <Button
                variant={buttonVariant}
                color="primary"
                className={buttonClassName}
                startIcon={
                  buttonVariant !== "text" ? <PrintOutlined /> : undefined
                }
                size="small"
                onClick={() => open("label")}
              >
                {t("LABEL")}
              </Button>
            )}
          {!!row.trackingUrl && (
            <Button
              variant={
                buttonVariant === "contained" ? "outlined" : buttonVariant
              }
              color="primary"
              className={buttonClassName}
              startIcon={
                buttonVariant !== "text" ? <OpenInNewOutlined /> : undefined
              }
              size="small"
              component="a"
              href={row.trackingUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t("TRACKING")}
            </Button>
          )}
          {row.method === "international" &&
            !!row.trackingNumber &&
            !!row.labelUrl && (
              <Button
                variant={
                  buttonVariant === "contained" ? "outlined" : buttonVariant
                }
                color="primary"
                className={buttonClassName}
                startIcon={
                  buttonVariant !== "text" ? <ReceiptLongOutlined /> : undefined
                }
                size="small"
                onClick={() => open("invoice")}
              >
                {t("INVOICE")}
              </Button>
            )}
          {row.method === "international" && !!row.imageUrl && (
            <Button
              variant={
                buttonVariant === "contained" ? "outlined" : buttonVariant
              }
              color="primary"
              className={buttonClassName}
              startIcon={
                buttonVariant !== "text" ? <ImageOutlined /> : undefined
              }
              size="small"
              onClick={() => open("image")}
            >
              {t("SHIPMENT_IMAGE")}
            </Button>
          )}
        </div>
      )}
      <Dialog open={!!mode} fullWidth maxWidth="lg" onClose={close}>
        <DialogTitle>
          {t(
            mode === "invoice"
              ? "INVOICE"
              : mode === "image"
                ? "SHIPMENT_IMAGE"
                : "LABEL",
          )}
        </DialogTitle>
        <DialogContent>
          {busy && <LinearProgress />}
          {error && (
            <Alert
              severity="error"
              action={
                <Button disabled={busy} onClick={() => open(mode, true)}>
                  {t("RETRY")}
                </Button>
              }
            >
              {error}
            </Alert>
          )}
          {!error &&
            (url ? (
              mode === "image" ? (
                <img
                  src={url}
                  alt={t("SHIPMENT_IMAGE")}
                  className="max-w-full mx-auto"
                  onError={() => setPreviewFailed(true)}
                />
              ) : (
                <Suspense fallback={<LinearProgress />}>
                  <PDFViewer
                    key={url}
                    pdfUrl={url}
                    onError={previewError}
                    actions={{
                      previous: t("PDF_PREVIOUS"),
                      next: t("PDF_NEXT"),
                    }}
                    labels={{
                      page: t("PDF_PAGE"),
                      zoomIn: t("PDF_ZOOM_IN"),
                      zoomOut: t("PDF_ZOOM_OUT"),
                      fit: t("PDF_FIT"),
                      loading: t("PDF_LOADING"),
                      error: t("PREVIEW_FAILED"),
                    }}
                  />
                </Suspense>
              )
            ) : mode === "invoice" ? (
              <div
                ref={invoice}
                className="p-24 space-y-16 bg-white text-black"
                dir="ltr"
                data-testid="shipment-invoice"
              >
                <Typography variant="h5">
                  Ashamco Express — {t("COMMERCIAL_INVOICE")}
                </Typography>
                <Typography>
                  {row.shippingCompany?.name} · {row.trackingNumber} ·{" "}
                  {row.invoiceNumber} · {formatDate(row.createdAt)}
                </Typography>
                <Typography>
                  {row.user?.firstName} {row.user?.lastName} · {row.user?.email}
                </Typography>
                <div className="grid grid-cols-2 gap-24">
                  {(["sender", "receiver"] as const).map((prefix) => (
                    <div key={prefix}>
                      <Typography variant="h6">
                        {t(
                          prefix === "sender"
                            ? "SENDER_DETAILS"
                            : "RECEIVER_DETAILS",
                        )}
                      </Typography>
                      {(
                        [
                          "Name",
                          "Email",
                          "Phone",
                          "CountryName",
                          "StateName",
                          "CityName",
                          "Street",
                          "ZipCode",
                        ] as const
                      ).map((field) => (
                        <Typography key={field}>
                          {value[`${prefix}${field}`]}
                        </Typography>
                      ))}
                    </div>
                  ))}
                </div>
                <Typography>{value.description}</Typography>
                <Typography>
                  {value.length} × {value.width} × {value.height} cm ·{" "}
                  {value.weight} kg · {value.packagesCount}{" "}
                  {t("PACKAGES_COUNT")}
                </Typography>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>{t("PRODUCT_NAME")}</TableCell>
                      <TableCell>{t("PRODUCT_PRICE")}</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {products.map((item, i) => (
                      <TableRow key={i}>
                        <TableCell>{item.title}</TableCell>
                        <TableCell>{Currency(item.price ?? 0)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <Typography>
                  {t("TOTAL")}:{" "}
                  {Currency(
                    products.reduce(
                      (sum, item) => sum + Number(item.price || 0),
                      0,
                    ),
                  )}
                </Typography>
              </div>
            ) : null)}
          {previewFailed && (
            <Alert
              severity="warning"
              action={
                <Button disabled={busy} onClick={() => open(mode, true)}>
                  {t("RETRY")}
                </Button>
              }
            >
              {t("PREVIEW_FAILED")}
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          {/* Original carrier-waybill action is hidden for now; the viewer uses
              labelUrl first and originalLabelUrl as the fallback. */}
          {/* <Button>{t("ORIGINAL_CARRIER_LABEL")}</Button> */}
          <Button
            color="primary"
            variant="contained"
            disabled={busy || !!error || (!url && mode !== "invoice")}
            onClick={download}
          >
            {t("DOWNLOAD")}
          </Button>
          {url && (
            <Button
              color="primary"
              variant="outlined"
              component="a"
              href={url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t("OPEN_DOCUMENT")}
            </Button>
          )}
          <Button
            color="primary"
            variant="outlined"
            disabled={busy}
            onClick={close}
          >
            {t("CLOSE")}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
