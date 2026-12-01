import { useEffect, useRef, useState } from "react";
import { Controller, useFormContext } from "react-hook-form";
import { useTranslation } from "react-i18next";
import PhoneInput from "mui-phone-input";
import { CustomPhoneNumberProps } from "./Utils";
import {
  joinPhoneValue,
  normalizePhoneDigits,
  phoneDigits,
  splitPhoneValue,
} from "./phoneValue";

function CustomPhoneNumber({
  label,
  name = "phone",
  size,
  disabled,
  required = true,
  className = "mt-8 mb-16 w-full",
  hideCountryCodeSelector = false,
  codeName,
  serialized = false,
}: CustomPhoneNumberProps) {
  const { t, i18n } = useTranslation("public");
  const methods = useFormContext();
  const { control, watch, setValue } = methods;
  const country = codeName ? watch(codeName) : undefined;
  const phone = watch(name);
  const current = codeName
    ? { code: country || "+966", number: phoneDigits(phone) }
    : splitPhoneValue(phone || "");
  const value = joinPhoneValue(current.code, current.number, false);
  const formValue = JSON.stringify([country, phone]);
  const lastValue = useRef(formValue);
  const [version, setVersion] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const countryChange = useRef<(value: string) => void>(() => {});

  // The package's country menu dispatches a native change event, which React
  // does not always forward through onChange. Bridge that event only.
  useEffect(() => {
    const input = inputRef.current;
    const onCountryChange = (event: Event) => {
      if (!event.isTrusted && input) countryChange.current(input.value);
    };
    input?.addEventListener("change", onCountryChange);
    return () => input?.removeEventListener("change", onCountryChange);
  }, [version]);

  countryChange.current = (raw) => {
    const next = splitPhoneValue(raw);
    if (next.number) return;
    const nextValue = codeName
      ? current.number
      : joinPhoneValue(next.code, current.number, serialized);
    lastValue.current = JSON.stringify([
      codeName ? next.code : undefined,
      nextValue,
    ]);
    if (codeName)
      setValue(codeName, next.code, { shouldDirty: true, shouldValidate: true });
    setValue(name, nextValue, { shouldDirty: true, shouldValidate: true });
    setVersion((previous) => previous + 1);
  };

  // The package only reads its initial value. Resync loaded/reset forms,
  // without remounting the input or moving focus on ordinary keystrokes.
  useEffect(() => {
    if (lastValue.current !== formValue) {
      lastValue.current = formValue;
      setVersion((previous) => previous + 1);
    }
  }, [formValue]);

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <PhoneInput
          key={version}
          {...field}
          inputRef={(input) => {
            inputRef.current = input;
            field.ref(input);
          }}
          value={value}
          className={className}
          lang={i18n.language}
          onChange={(next) => {
            const code = next.countryCode ? `+${next.countryCode}` : "";
            let national = phoneDigits(
              `${next.areaCode || ""}${next.phoneNumber || ""}`,
            );
            // Country selection emits just the new prefix. Keep the entered
            // national number and let the package format it for that country.
            if (code && code !== current.code && !national) {
              national = current.number;
              setVersion((previous) => previous + 1);
            }
            const nextValue = codeName
              ? national
              : joinPhoneValue(code, national, serialized);
            lastValue.current = JSON.stringify([
              codeName ? code : undefined,
              nextValue,
            ]);
            if (codeName)
              setValue(codeName, code, {
                shouldDirty: true,
                shouldValidate: true,
              });
            field.onChange(nextValue);
          }}
          disableParentheses
          enableSearch
          label={label ?? t("PHONE_NUMBER")}
          variant="outlined"
          fullWidth
          size={size}
          disabled={disabled}
          required={required}
          disableDropdown={hideCountryCodeSelector}
          inputProps={{
            inputMode: "tel",
            dir: "ltr",
            onInputCapture: (event) => {
              const input = event.currentTarget;
              const normalized = normalizePhoneDigits(input.value);
              if (normalized !== input.value)
                Object.getOwnPropertyDescriptor(
                  HTMLInputElement.prototype,
                  "value",
                )?.set?.call(input, normalized);
            },
          }}
          error={
            !!fieldState.error ||
            !!(codeName && methods.getFieldState(codeName).error)
          }
          helperText={
            fieldState.error?.message ||
            (codeName && methods.getFieldState(codeName).error?.message)
          }
          searchVariant="standard"
          classes={{ root: "w-full" }}
        />
      )}
    />
  );
}

export default CustomPhoneNumber;
