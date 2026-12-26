import { useState } from "react";
import { Alert, TextField, Typography } from "@mui/material";
import { Controller, useFormContext } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import CustomDialog from "app/shared-components/custom-dialog/CustomDialog";
import { useAppSelector } from "app/store/hooks";
import { selectUser } from "src/app/auth/user/store/userSlice";
import { getApiErrorMessage } from "src/app/main/utils/apiErrorMessage";
import { optionalStringValidation } from "src/app/main/utils/validations";
import { useSetKycStatusMutation } from "../KycApi";
import { canReviewKyc } from "../Utils";

function RejectionNotes() {
  const { t } = useTranslation("kycApp");
  const { control, formState } = useFormContext<{ notes?: string }>();
  return (
    <Controller
      name="notes"
      control={control}
      render={({ field }) => (
        <TextField
          {...field}
          value={field.value || ""}
          className="mt-24 mb-16"
          label={t("REJECTION_NOTES")}
          fullWidth
          autoFocus
          disabled={formState.isSubmitting}
        />
      )}
    />
  );
}

export default function KycDecisionDialog({
  id,
  userId,
  status,
  next,
  onClose,
}: {
  id: string;
  userId?: string;
  status: string;
  next: "approved" | "rejected";
  onClose: () => void;
}) {
  const { t } = useTranslation("kycApp"),
    user = useAppSelector(selectUser);
  const [setStatus, updating] = useSetKycStatusMutation();
  const [error, setError] = useState("");
  const approval = next === "approved",
    key = approval ? "CONFIRMED" : "REFUSED";
  return (
    <CustomDialog
      title={<span id="kyc-decision-title">{t(`CONVERT_TO_${key}_TITLE`)}</span>}
      successTitle={approval}
      errorTitle={!approval}
      customCloseAction={() => {
        if (!updating.isLoading) onClose();
      }}
      formCancelButtonProps={{ disabled: updating.isLoading }}
      closeIcon
      form
      formMode="onSubmit"
      formSchema={z.object({ notes: optionalStringValidation() })}
      formDefaultValues={{ notes: "" }}
      message={
        <>
          <Typography className="mt-16">
            {t(approval ? "CONVERT_TO_CONFIRMED_MESSAGE" : "CONVERT_TO_REFUSED_MESSAGE")}
          </Typography>
          {!approval && <RejectionNotes />}
          {error && (
            <Alert severity="error" className="mt-16">
              {error}
            </Alert>
          )}
        </>
      }
      formSubmitButtonTitle={t("CONVERT")}
      formSubmitButtonProps={
        {
          color: approval ? "success" : "error",
          disabled: updating.isLoading || !canReviewKyc(user, status),
          "data-testid": "kyc-decision-submit",
        } as object
      }
      handleSubmitForm={async (data: { notes?: string }) => {
        if (updating.isLoading || !canReviewKyc(user, status))
          throw t("DECISION_UNAVAILABLE");
        setError("");
        try {
          const result = await setStatus({
            id,
            userId,
            status: next,
            ...(approval ? {} : { notes: data.notes || "" }),
          }).unwrap();
          // Response schemas are undocumented: a 2xx is success unless the body
          // explicitly reports a different record or decision.
          const returnedId = result?.id || result?._id;
          if (
            (returnedId && returnedId !== id) ||
            (result?.status && result.status !== next)
          )
            throw new Error("Decision was not confirmed");
          return t(`CONVERTED_TO_${key}_SUCCESSFULLY`);
        } catch (submissionError) {
          const message = getApiErrorMessage(
            submissionError,
            t(`SOMETHING_WENT_WRONG_WHEN_CONVERT_TO_${key}`),
          );
          setError(message);
          throw message;
        }
      }}
    />
  );
}
