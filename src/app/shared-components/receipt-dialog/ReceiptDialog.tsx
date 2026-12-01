import { useEffect, useState } from "react";
import { Alert, Button, CircularProgress } from "@mui/material";
import { useTranslation } from "react-i18next";
import CustomDialog from "app/shared-components/custom-dialog/CustomDialog";
import { receiptFormat } from "./receiptFile";

export type ReceiptDialogProps = {
  id: string;
  url: string;
  reference?: string;
  onClose: () => void;
};
export default function ReceiptDialog({
  id,
  url,
  reference,
  onClose,
  titleId,
  testId,
}: ReceiptDialogProps & { titleId: string; testId: string }) {
  const { t } = useTranslation("public");
  const [attempt, setAttempt] = useState(0);
  const [file, setFile] = useState<{
    blob: Blob;
    src: string;
    format: Awaited<ReturnType<typeof receiptFormat>>;
  }>();
  const [busy, setBusy] = useState(true),
    [failed, setFailed] = useState(false),
    [previewFailed, setPreviewFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    let active = true,
      objectUrl: string;
    setBusy(true);
    setFailed(false);
    setPreviewFailed(false);
    setFile(undefined);
    void (async () => {
      try {
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) throw new Error("Receipt unavailable");
        const source = await response.blob();
        const format = await receiptFormat(source, url);
        if (!active) return;
        const blob = new Blob([source], {
          type: format.mime || "application/octet-stream",
        });
        objectUrl = URL.createObjectURL(blob);
        setFile({ blob, src: objectUrl, format });
      } catch {
        if (active) setFailed(true);
      } finally {
        if (active) setBusy(false);
      }
    })();
    return () => {
      active = false;
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url, attempt]);
  function download() {
    if (!file) return;
    const downloadUrl = URL.createObjectURL(file.blob);
    const anchor = document.createElement("a");
    anchor.href = downloadUrl;
    anchor.download = `${id}.${file.format.extension}`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
  }
  return (
    <CustomDialog
      title={<span id={titleId}>{t("RECEIPT_FILE")}</span>}
      closeIcon
      customCloseAction={onClose}
      message={
        <div className="w-full min-w-0 space-y-16" data-testid={testId}>
          {busy && (
            <div className="p-24 text-center">
              <CircularProgress aria-label={t("RECEIPT_LOADING")} />
            </div>
          )}
          {(failed || previewFailed) && (
            <Alert
              severity="error"
              action={
                <Button onClick={() => setAttempt((value) => value + 1)}>
                  {t("RECEIPT_RETRY")}
                </Button>
              }
            >
              {t("RECEIPT_LOAD_ERROR")}
            </Alert>
          )}
          {file && (
            <>
              {file.format.preview === "pdf" ? (
                <iframe
                  title={t("RECEIPT_FILE")}
                  src={file.src}
                  className="w-full h-[60vh] border-0 rounded-8"
                />
              ) : file.format.preview === "image" && !previewFailed ? (
                <img
                  src={file.src}
                  alt={reference || t("RECEIPT_FILE")}
                  className="w-full h-auto"
                  onError={() => setPreviewFailed(true)}
                />
              ) : (
                <Alert severity="info">{t("RECEIPT_DOWNLOAD_ONLY")}</Alert>
              )}
              {file.format.preview !== "none" && (
                <Button
                  component="a"
                  href={file.src}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t("RECEIPT_OPEN")}
                </Button>
              )}
            </>
          )}
        </div>
      }
      cancelButtonTitle={t("CANCEL")}
      submitButtonTitle={t("RECEIPT_DOWNLOAD")}
      submitButtonProps={{ color: "secondary", disabled: busy || !file }}
      onSubmit={download}
    />
  );
}
