import { useState } from "react";
import { Alert } from "@mui/material";
import { useTranslation } from "react-i18next";
import CustomDialog from "app/shared-components/custom-dialog/CustomDialog";
import { getApiErrorMessage } from "src/app/main/utils/apiErrorMessage";
import { useCreateKycMutation } from "../KycApi";
import {
  KycForm,
  kycDefaultValues,
  kycSchema,
  toKycPayload,
} from "../models/KycSchema";
import KycFormFields from "./KycFormFields";

/** Verification form. Drafts survive failures; submit/close lock while uploading or saving. */
export default function KycDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation("kycApp");
  const [create, creating] = useCreateKycMutation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <CustomDialog
      title={<span id="kyc-dialog-title">{t("KYC_DIALOG_TITLE")}</span>}
      closeIcon
      customCloseAction={() => {
        if (!busy && !creating.isLoading) onClose();
      }}
      formCancelButtonProps={{ disabled: busy || creating.isLoading }}
      form
      formMode="onSubmit"
      formSchema={kycSchema(t)}
      formDefaultValues={kycDefaultValues}
      message={
        <>
          <KycFormFields
            onBusy={setBusy}
            disabled={creating.isLoading}
            busy={busy}
          />
          {error && (
            <Alert severity="error" className="mt-16">
              {error}
            </Alert>
          )}
        </>
      }
      formSubmitButtonTitle={t("SUBMIT")}
      formSubmitButtonProps={
        {
          disabled: busy || creating.isLoading,
          "data-testid": "kyc-submit",
        } as object
      }
      handleSubmitForm={async (data: KycForm) => {
        if (busy || creating.isLoading) throw t("KYC_BUSY");
        setError("");
        try {
          await create(toKycPayload(data)).unwrap();
          return t("KYC_SUBMITTED_SUCCESSFULLY");
        } catch (submissionError) {
          const message = getApiErrorMessage(
            submissionError,
            t("SOMETHING_WENT_WRONG_WHEN_SUBMIT_KYC"),
          );
          setError(message);
          throw message;
        }
      }}
    />
  );
}
