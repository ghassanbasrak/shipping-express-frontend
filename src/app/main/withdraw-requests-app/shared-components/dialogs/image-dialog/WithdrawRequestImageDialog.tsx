import ReceiptDialog, { ReceiptDialogProps } from "app/shared-components/receipt-dialog/ReceiptDialog";
export default function WithdrawRequestImageDialog(props: ReceiptDialogProps) {
  return <ReceiptDialog {...props} titleId="withdraw-request-image-title" testId="withdraw-request-image" />;
}
