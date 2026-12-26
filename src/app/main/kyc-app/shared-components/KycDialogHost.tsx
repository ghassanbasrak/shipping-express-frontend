import {
  Alert,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
} from "@mui/material";
import { useTranslation } from "react-i18next";
import useKycStatus from "../hooks/useKycStatus";
import KycDialog from "./KycDialog";

/**
 * Dialog for the Verify action. The content follows the fresh status read:
 * form when nothing is approved or pending, an explanation otherwise, and a
 * retry when the status could not be read (the form never opens on a read error).
 */
export default function KycDialogHost({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation("kycApp");
  const { status, refetch } = useKycStatus({ fresh: true });
  const showForm = status === "none" || status === "rejected";
  return (
    <Dialog
      open={open}
      onClose={showForm ? undefined : onClose}
      fullWidth
      maxWidth="sm"
      aria-labelledby="kyc-dialog-title"
    >
      {showForm ? (
        <KycDialog onClose={onClose} />
      ) : (
        <>
          <DialogTitle id="kyc-dialog-title">{t("KYC_DIALOG_TITLE")}</DialogTitle>
          <DialogContent>
            {status === "loading" && (
              <div className="flex justify-center p-16">
                <CircularProgress size={28} />
              </div>
            )}
            {status === "error" && (
              <Alert
                severity="error"
                action={<Button onClick={() => refetch()}>{t("RETRY")}</Button>}
              >
                {t("KYC_CHECK_ERROR")}
              </Alert>
            )}
            {status === "pending" && (
              <Alert severity="info">{t("KYC_PENDING_MESSAGE")}</Alert>
            )}
            {status === "approved" && (
              <Alert severity="success">{t("KYC_APPROVED_MESSAGE")}</Alert>
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={onClose}>{t("CLOSE")}</Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
}
