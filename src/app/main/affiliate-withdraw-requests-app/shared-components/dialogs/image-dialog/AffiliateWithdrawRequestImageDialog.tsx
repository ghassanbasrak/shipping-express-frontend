import ReceiptDialog, { ReceiptDialogProps } from "app/shared-components/receipt-dialog/ReceiptDialog";
export default function AffiliateWithdrawRequestImageDialog(props: ReceiptDialogProps) {
  return <ReceiptDialog {...props} titleId="affiliate-withdraw-request-image-title" testId="affiliate-withdraw-request-image" />;
}
