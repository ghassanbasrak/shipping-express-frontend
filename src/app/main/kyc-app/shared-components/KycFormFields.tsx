import { MenuItem, TextField, Typography } from "@mui/material";
import { Controller, useFormContext, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import MediaInput from "app/shared-components/media-input/MediaInput";
import { MediaInputTypes } from "app/shared-components/media-input/Utils";
import { KycForm, kycFieldsByType, kycRequiredFields } from "../models/KycSchema";
import { kycUserTypes, toKycUserTypeTitle } from "../Utils";

const textFields = ["name", "crNumber", "taxNumber", "notes"] as const;
const fileFields = [
  "identityUrl",
  "crUrl",
  "taxCertificateUrl",
  "freelanceDocumentUrl",
] as const;
const labels: Record<string, string> = {
  name: "NAME",
  crNumber: "CR_NUMBER",
  taxNumber: "TAX_NUMBER",
  notes: "NOTES",
  identityUrl: "IDENTITY_DOCUMENT",
  crUrl: "CR_DOCUMENT",
  taxCertificateUrl: "TAX_CERTIFICATE",
  freelanceDocumentUrl: "FREELANCE_DOCUMENT",
};

/**
 * IBAN certificate and national short address are prepared for the backend but
 * stay disabled: they are not form fields, so they can never be submitted or
 * stored until the API supports them.
 */
function PendingBackendFields() {
  const { t } = useTranslation("kycApp");
  return (
    <div
      className="mt-8 p-16 rounded-12 border border-divider space-y-16"
      data-testid="kyc-pending-backend-fields"
    >
      <Typography className="font-semibold">
        {t("AWAITING_BACKEND_TITLE")}
      </Typography>
      <Typography className="text-12" color="text.secondary">
        {t("AWAITING_BACKEND_SUPPORT")}
      </Typography>
      <TextField
        disabled
        fullWidth
        label={t("NATIONAL_SHORT_ADDRESS")}
        value=""
        inputProps={{ "data-testid": "kyc-national-address-disabled" }}
      />
      <TextField
        disabled
        fullWidth
        label={t("IBAN_CERTIFICATE")}
        value=""
        placeholder={t("UPLOAD_UNAVAILABLE")}
        inputProps={{ "data-testid": "kyc-iban-certificate-disabled" }}
      />
    </div>
  );
}

export default function KycFormFields({
  onBusy,
  disabled,
  busy,
}: {
  onBusy: (busy: boolean) => void;
  disabled?: boolean;
  /** An upload is running: switching account type would unmount it mid-upload. */
  busy?: boolean;
}) {
  const { t } = useTranslation("kycApp");
  const {
    control,
    formState: { errors },
  } = useFormContext<KycForm>();
  const userType = useWatch({ control, name: "userType" });
  const visible = kycFieldsByType[userType] || [];
  const required = kycRequiredFields[userType] || [];
  return (
    <div className="mt-16 flex flex-col gap-16">
      <Typography color="text.secondary">{t("KYC_DIALOG_INTRO")}</Typography>
      <Controller
        name="userType"
        control={control}
        render={({ field }) => (
          <TextField
            {...field}
            value={field.value || ""}
            select
            required
            fullWidth
            label={t("ACCOUNT_TYPE")}
            error={!!errors.userType}
            helperText={errors.userType?.message}
            disabled={disabled || busy}
            inputProps={{ "data-testid": "kyc-user-type" }}
          >
            {Object.values(kycUserTypes).map((type) => (
              <MenuItem key={type} value={type}>
                {t(toKycUserTypeTitle(type))}
              </MenuItem>
            ))}
          </TextField>
        )}
      />
      {textFields
        .filter((name) => visible.includes(name))
        .map((name) => (
          <Controller
            key={name}
            name={name}
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                value={field.value || ""}
                fullWidth
                multiline={name === "notes"}
                minRows={name === "notes" ? 2 : undefined}
                required={required.includes(name)}
                label={t(labels[name])}
                error={!!errors[name]}
                helperText={errors[name]?.message}
                disabled={disabled}
                inputProps={{ "data-testid": `kyc-${name}` }}
              />
            )}
          />
        ))}
      {fileFields
        .filter((name) => visible.includes(name))
        .map((name) => (
          <MediaInput
            key={name}
            type={MediaInputTypes.file}
            name={name}
            label={t(labels[name])}
            accept="image/*,application/pdf"
            required={required.includes(name)}
            disabled={disabled}
            onBusy={onBusy}
          />
        ))}
      <PendingBackendFields />
    </div>
  );
}
