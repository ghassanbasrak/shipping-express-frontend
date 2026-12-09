import { useState } from "react";
import { Alert, Button } from "@mui/material";
import { useTranslation } from "react-i18next";
import useKycStatus from "../hooks/useKycStatus";
import KycDialogHost from "./KycDialogHost";

/**
 * Persistent merchant banner mounted in the layout above every page. Hidden for
 * staff, unready accounts and approved merchants; never dismissable.
 */
export default function KycAlert() {
  const { t } = useTranslation("kycApp");
  const { status, refetch } = useKycStatus();
  const [open, setOpen] = useState(false);
  if (status === "inactive" || status === "loading" || status === "approved")
    return null;
  const config = {
    none: { severity: "warning", message: "KYC_REQUIRED_MESSAGE", action: "VERIFY" },
    rejected: { severity: "error", message: "KYC_REJECTED_MESSAGE", action: "VERIFY_AGAIN" },
    pending: { severity: "info", message: "KYC_PENDING_MESSAGE", action: "" },
    error: { severity: "warning", message: "KYC_CHECK_ERROR", action: "RETRY" },
  }[status] as { severity: "warning" | "error" | "info"; message: string; action: string };
  return (
    <>
      <Alert
        severity={config.severity}
        square
        className="relative z-10"
        data-testid="kyc-alert"
        action={
          config.action ? (
            <Button
              color="inherit"
              size="small"
              data-testid="kyc-verify"
              onClick={() => (status === "error" ? refetch() : setOpen(true))}
            >
              {t(config.action)}
            </Button>
          ) : undefined
        }
      >
        {status === "none" && <strong>{t("KYC_REQUIRED_TITLE")} </strong>}
        {t(config.message)}
      </Alert>
      {open && <KycDialogHost open onClose={() => setOpen(false)} />}
    </>
  );
}
