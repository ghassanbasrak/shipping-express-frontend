import { ReactNode, useState } from "react";
import { Alert, Button, CircularProgress } from "@mui/material";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import useKycStatus from "../hooks/useKycStatus";
import KycDialogHost from "./KycDialogHost";

/**
 * Blocks merchant withdrawal creation until KYC is approved. Wraps the
 * withdrawal route and only applies to `/new`; existing records and non-merchant
 * roles pass through. A failed status read keeps the form closed with a retry.
 */
export default function KycGate({ children }: { children: ReactNode }) {
  const { withdrawRequestId } = useParams();
  const { t } = useTranslation("kycApp");
  const { status, refetch } = useKycStatus({ fresh: true });
  const [open, setOpen] = useState(false);
  if (withdrawRequestId !== "new" || status === "inactive" || status === "approved")
    return <>{children}</>;
  if (status === "loading")
    return (
      <div className="flex flex-auto items-center justify-center p-32">
        <CircularProgress />
      </div>
    );
  return (
    <div className="p-24 max-w-640 mx-auto w-full" data-testid="kyc-gate">
      <Alert
        severity={status === "error" ? "error" : status === "pending" ? "info" : "warning"}
        action={
          status === "error" ? (
            <Button color="inherit" onClick={() => refetch()}>
              {t("RETRY")}
            </Button>
          ) : status === "pending" ? undefined : (
            <Button color="inherit" onClick={() => setOpen(true)}>
              {t(status === "rejected" ? "VERIFY_AGAIN" : "VERIFY")}
            </Button>
          )
        }
      >
        {t(
          status === "error"
            ? "KYC_CHECK_ERROR"
            : status === "pending"
              ? "KYC_WITHDRAW_PENDING"
              : "KYC_WITHDRAW_BLOCKED",
        )}
      </Alert>
      <Button component={Link} to="/withdraw-requests/all" className="mt-16">
        {t("BACK_TO_WITHDRAWALS")}
      </Button>
      {open && <KycDialogHost open onClose={() => setOpen(false)} />}
    </div>
  );
}
