import { useState } from "react";
import KycDialogHost from "../shared-components/KycDialogHost";
import useKycStatus from "./useKycStatus";

/**
 * For entry points that start a merchant withdrawal. Approved (or non-merchant)
 * callers navigate normally; everyone else opens the verification dialog instead.
 */
export default function useKycWithdrawalAction() {
  const { status, refetch } = useKycStatus();
  const [open, setOpen] = useState(false);
  const allowed = status === "inactive" || status === "approved";
  return {
    allowed,
    onBlockedClick: (event?: { preventDefault: () => void }) => {
      event?.preventDefault();
      if (status === "error") refetch();
      setOpen(true);
    },
    dialog: open ? <KycDialogHost open onClose={() => setOpen(false)} /> : null,
  };
}
