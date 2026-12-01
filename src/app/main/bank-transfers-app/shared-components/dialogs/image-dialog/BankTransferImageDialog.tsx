import ReceiptDialog, {
  ReceiptDialogProps,
} from "app/shared-components/receipt-dialog/ReceiptDialog";
export default function BankTransferImageDialog(props: ReceiptDialogProps) {
  return (
    <ReceiptDialog
      {...props}
      titleId="bank-transfer-image-title"
      testId="bank-transfer-image"
    />
  );
}
