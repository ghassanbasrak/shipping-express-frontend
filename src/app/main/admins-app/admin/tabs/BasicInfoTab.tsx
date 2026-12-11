import CustomPhoneNumber from "app/shared-components/custom-phone-number/CustomPhoneNumber";
import { Button, MenuItem, TextField, Typography } from "@mui/material";
import { Controller, useFormContext } from "react-hook-form";
import { useTranslation } from "react-i18next";
import IAdmin from "../../models/IAdmin";
import {
  adminPermissionPresets,
  adminRoles,
  applyAdminPermissionPreset,
  toAdminRoleTitle,
  toAdminRoleFeatures,
} from "../../Utils";
import AdminPermissionFeatures from "../components/AdminPermissionFeatures";

export default function BasicInfoTab({
  disabled = false,
}: {
  admin?: IAdmin;
  disabled?: boolean;
}) {
  const { t } = useTranslation("adminsApp");
  const {
    control,
    watch,
    setValue,
    getValues,
    formState: { errors },
  } = useFormContext<IAdmin>();
  const values = watch();
  return (
    <div className="space-y-16">
      <Typography className="text-18 font-semibold">
        {t("MAIN_INFORMATION")}
      </Typography>
      <TextField
        fullWidth
        disabled
        label={t("NAME")}
        value={`${values.firstName || ""} ${values.lastName || ""}`}
      />
      <TextField
        fullWidth
        disabled
        label={t("EMAIL")}
        inputProps={{ dir: "ltr" }}
        value={values.email || ""}
      />
      <CustomPhoneNumber
        name="phone"
        label={t("PHONE_NUMBER")}
        disabled
        required={false}
        className="w-full"
      />
      <Controller
        name="role"
        control={control}
        render={({ field, fieldState }) => (
          <TextField
            {...field}
            fullWidth
            select
            disabled={disabled}
            label={t("ROLE")}
            error={!!fieldState.error}
            helperText={fieldState.error?.message}
            onChange={(event) => {
              field.onChange(event);
              setValue("features", toAdminRoleFeatures(event.target.value), {
                shouldDirty: true,
                shouldValidate: true,
              });
            }}
          >
            {Object.values(adminRoles).map((role) => (
              <MenuItem key={role} value={role}>
                {t(toAdminRoleTitle(role))} (
                {t(`${toAdminRoleTitle(role)}_MESSAGE`)})
              </MenuItem>
            ))}
          </TextField>
        )}
      />
      <Typography className="text-18 font-semibold">
        {t("ADMIN_PERMISSIONS")}
      </Typography>
      {errors.features?.message && (
        <Typography color="error">{errors.features.message}</Typography>
      )}
      <section
        className="space-y-8"
        aria-label={t("PERMISSION_PRESETS")}
        data-testid="permission-presets"
      >
        <Typography className="font-semibold">
          {t("PERMISSION_PRESETS")}
        </Typography>
        <Typography color="text.secondary" className="text-14">
          {t("PERMISSION_PRESETS_HINT")}
        </Typography>
        <div className="flex flex-wrap gap-8">
          {adminPermissionPresets.map((preset) => (
            <Button
              key={preset.id}
              variant="outlined"
              color="primary"
              className="rounded-8"
              disabled={disabled || !!preset.unavailableReasonKey}
              data-testid={`permission-preset-${preset.id}`}
              onClick={() => {
                // Explicit user action only; the result stays editable.
                setValue("role", adminRoles.employee, {
                  shouldDirty: true,
                  shouldValidate: true,
                });
                setValue(
                  "features",
                  applyAdminPermissionPreset(
                    preset.id,
                    getValues("features") || [],
                  ),
                  { shouldDirty: true, shouldValidate: true },
                );
              }}
            >
              {t(preset.titleKey)}
            </Button>
          ))}
        </div>
        <ul className="list-disc ps-20 text-14">
          {adminPermissionPresets.map((preset) => (
            <li key={preset.id}>
              <strong>{t(preset.titleKey)}</strong>:{" "}
              {t(preset.unavailableReasonKey || preset.descriptionKey)}
            </li>
          ))}
        </ul>
      </section>
      <AdminPermissionFeatures disabled={disabled} />
    </div>
  );
}
