import { Controller, useFormContext } from "react-hook-form";
import { useTranslation } from "react-i18next";
import {
  Autocomplete,
  InputAdornment,
  TextField,
  Typography,
  createFilterOptions,
} from "@mui/material";
import { CustomPhoneNumberProps, phoneNumberCountries } from "./Utils";
import { joinPhoneValue, phoneDigits, splitPhoneValue } from "./phoneValue";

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
  const codeLabel = i18n.language.startsWith("ar")
    ? "مفتاح الدولة"
    : "Country code";
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const current = codeName
          ? { code: country || "+966", number: phoneDigits(field.value) }
          : splitPhoneValue(field.value || "");
        const selected = phoneNumberCountries.find(
          (item) => item.code === current.code,
        );
        function change(code: string, number: string) {
          if (codeName)
            setValue(codeName, code, {
              shouldDirty: true,
              shouldValidate: true,
            });
          field.onChange(
            codeName
              ? phoneDigits(number)
              : joinPhoneValue(code, number, serialized),
          );
        }
        return (
          <TextField
            name={field.name}
            inputRef={field.ref}
            onBlur={field.onBlur}
            value={current.number}
            className={className}
            type="tel"
            onChange={(event) => {
              const raw = event.target.value;
              const next = raw.trim().startsWith("+")
                ? splitPhoneValue(raw.trim(), current.code)
                : { code: current.code, number: raw };
              change(next.code, next.number);
            }}
            label={label ?? t("PHONE_NUMBER")}
            variant="outlined"
            fullWidth
            size={size}
            disabled={disabled}
            required={required}
            InputLabelProps={{ shrink: true }}
            inputProps={{ inputMode: "tel", dir: "ltr" }}
            error={
              !!fieldState.error ||
              !!(codeName && methods.getFieldState(codeName).error)
            }
            helperText={
              fieldState.error?.message ||
              (codeName && methods.getFieldState(codeName).error?.message)
            }
            InputProps={{
              startAdornment: (
                <InputAdornment position="start" className="max-w-[45%]">
                  {hideCountryCodeSelector ? (
                    <Typography dir="ltr">{current.code}</Typography>
                  ) : (
                    <Autocomplete
                      value={selected || null}
                      options={phoneNumberCountries}
                      disableClearable
                      disabled={disabled}
                      className="w-112 min-w-80"
                      size={size || "small"}
                      getOptionLabel={(item) => item.code}
                      isOptionEqualToValue={(a, b) => a.iso === b.iso}
                      filterOptions={createFilterOptions({
                        stringify: (
                          item: (typeof phoneNumberCountries)[number],
                        ) => `${item.name} ${item.code} ${item.iso}`,
                      })}
                      onChange={(_, item) => {
                        if (item) change(item.code, current.number);
                      }}
                      renderOption={(props, item) => (
                        <li {...props} key={item.iso} dir="ltr">
                          {item.name} ({item.code})
                        </li>
                      )}
                      renderInput={(params) => (
                        <TextField
                          {...params}
                          variant="standard"
                          inputProps={{
                            ...params.inputProps,
                            "aria-label": codeLabel,
                            dir: "ltr",
                          }}
                          InputProps={{
                            ...params.InputProps,
                            disableUnderline: true,
                          }}
                        />
                      )}
                    />
                  )}
                </InputAdornment>
              ),
            }}
          />
        );
      }}
    />
  );
}
export default CustomPhoneNumber;
