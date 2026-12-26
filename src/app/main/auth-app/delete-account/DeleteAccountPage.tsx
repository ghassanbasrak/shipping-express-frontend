import { useEffect, useRef } from "react";
import { z } from "zod";
import { Controller, useFormContext } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { TextField, Typography } from "@mui/material";
import { showMessage } from "@fuse/core/FuseMessage/fuseMessageSlice";
import { useAppDispatch } from "app/store/hooks";
import CustomPhoneNumber from "app/shared-components/custom-phone-number/CustomPhoneNumber";
import AuthLayout from "../AuthLayout";
import { AuthForm, AuthField, validation } from "../shared-components/AuthForm";

function DeleteAccountFields() {
  const { t } = useTranslation("ashamcoAuth");
  const {
    control,
    formState: { isSubmitting },
  } = useFormContext();
  return (
    <>
      <AuthField
        name="username"
        label={t("DELETE_USERNAME")}
        autoComplete="username"
        disabled={isSubmitting}
      />
      <AuthField
        name="name"
        label={t("DELETE_NAME")}
        autoComplete="name"
        disabled={isSubmitting}
      />
      <AuthField
        name="email"
        label={t("EMAIL")}
        type="email"
        autoComplete="email"
        disabled={isSubmitting}
      />
      <CustomPhoneNumber
        name="phone"
        codeName="phoneCountry"
        label={t("PHONE")}
        required
        disabled={isSubmitting}
        className="w-full"
      />
      <Controller
        name="text"
        control={control}
        render={({ field, fieldState }) => (
          <TextField
            {...field}
            id="delete-account-reason"
            label={t("DELETE_REASON")}
            fullWidth
            required
            multiline
            minRows={4}
            disabled={isSubmitting}
            error={!!fieldState.error}
            helperText={fieldState.error?.message}
          />
        )}
      />
    </>
  );
}

export default function DeleteAccountPage() {
  const { t } = useTranslation("ashamcoAuth");
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const mounted = useRef(true);
  const submitting = useRef(false);
  const v = validation(t);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  return (
    <AuthLayout
      title={t("DELETE_ACCOUNT")}
      description={t("DELETE_ACCOUNT_SUBTITLE")}
      product
    >
      <AuthForm
        schema={z
          .object({
            username: v.required,
            name: v.required,
            email: v.email,
            phoneCountry: v.phoneCountry,
            phone: v.phone,
            text: v.required,
          })
          .superRefine(v.validatePhone)}
        defaults={{
          username: "",
          name: "",
          email: "",
          phoneCountry: "+966",
          phone: "",
          text: "",
        }}
        submit={t("SEND_DELETE_REQUEST")}
        onSubmit={async () => {
          if (submitting.current) return;
          submitting.current = true;
          try {
            // Intentionally simulated: do not send, store, or delete account data.
            await new Promise((resolve) => setTimeout(resolve, 1500));
            if (!mounted.current) return;
            dispatch(
              showMessage({
                message: t("DELETE_THANKS"),
                variant: "success",
                autoHideDuration: 4000,
              }),
            );
            navigate("/");
          } finally {
            submitting.current = false;
          }
        }}
      >
        <DeleteAccountFields />
      </AuthForm>
      <Typography
        color="text.secondary"
        variant="body2"
        className="mt-32 text-center"
      >
        <Link to="/">{t("HOME")}</Link>
      </Typography>
    </AuthLayout>
  );
}
