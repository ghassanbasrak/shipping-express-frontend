import { useEffect, useRef, useState } from "react";
import { Alert, Autocomplete, Button, TextField } from "@mui/material";
import { Controller, useFormContext } from "react-hook-form";
import { useTranslation } from "react-i18next";
import CustomPhoneNumber from "app/shared-components/custom-phone-number/CustomPhoneNumber";
import {
  useGetShipmentUsersQuery,
  useGetShipmentUserQuery,
} from "src/app/main/shipment-users-app/ShipmentUsersApi";
import {
  savedShipmentContact,
  mergeSavedShipmentContact,
  defaultCountry,
  defaultCountryCode,
} from "../../Utils";
import type IShipmentUser from "src/app/main/shipment-users-app/models/IShipmentUser";
import ShipmentField from "./ShipmentField";
import ShipmentGeoField from "./ShipmentGeoField";
export default function ShipmentContactFields({
  prefix,
  path = "",
  disabled = false,
  calculator = false,
}: {
  prefix: "sender" | "receiver";
  path?: string;
  disabled?: boolean;
  calculator?: boolean;
}) {
  const { t } = useTranslation("shipmentsApp"),
    { watch, setValue, getValues, control } = useFormContext(),
    [search, setSearch] = useState(""),
    [chosen, setChosen] = useState<string>(),
    applied = useRef<string>(),
    selectionSnapshot = useRef<Record<string, unknown>>();
  const id = watch(`${path}${prefix}Id`),
    company = watch("shippingCompany"),
    local = watch("method") === "local";
  const users = useGetShipmentUsersQuery(
    { page: 0, pageSize: 50, typeFilter: prefix, searchText: search },
    { skip: calculator || disabled },
  );
  const selected = useGetShipmentUserQuery(id, {
    skip: calculator || !id || id === "new",
  });
  useEffect(() => {
    if (
      !chosen ||
      chosen === "new" ||
      applied.current === chosen ||
      selected.currentData?.id !== chosen ||
      getValues(`${path}${prefix}Id`) !== chosen
    )
      return;
    const incoming = savedShipmentContact(selected.currentData, prefix);
    const current = Object.fromEntries(
      Object.keys(incoming).map((key) => [key, getValues(`${path}${key}`)]),
    );
    const updates = mergeSavedShipmentContact(
      incoming,
      selectionSnapshot.current || current,
      current,
      prefix,
    );
    for (const [key, value] of Object.entries(updates))
      setValue(`${path}${key}`, value, {
        shouldDirty: true,
        shouldValidate: true,
      });
    applied.current = chosen;
  }, [chosen, selected.currentData, path, prefix, getValues, setValue]);
  const options = [
      {
        id: "new",
        fullName: t(
          prefix === "sender" ? "ADD_NEW_SENDER" : "ADD_NEW_RECEIVER",
        ),
      },
      ...(users.currentData?.results || []),
    ],
    current = options.find((item) => item.id === id) ||
      selected.currentData || { id: id || "new", fullName: id || "" };
  const phone = (
    name: string,
    code: string,
    label: string,
    required = false,
  ) => (
    <CustomPhoneNumber
      key={`${id}:${applied.current || ""}`}
      name={name}
      codeName={code}
      label={label}
      required={required}
      disabled={disabled}
      className="w-full min-w-0"
    />
  );
  const showState = true;
  return (
    <div className="w-full min-w-0" data-testid={`${path}${prefix}-contact`}>
      {!calculator && (users.isError || selected.isError) && (
        <Alert
          severity="error"
          className="mb-16"
          action={
            <Button
              onClick={() => {
                if (users.isError) users.refetch();
                if (selected.isError) selected.refetch();
              }}
            >
              {t("RETRY")}
            </Button>
          }
        >
          {t("CONTACT_LOOKUP_ERROR")}
        </Alert>
      )}
      <div className="grid grid-cols-1 gap-16 sm:grid-cols-2">
        {!calculator && (
          <>
            <Autocomplete
              className="sm:col-span-2"
              fullWidth
              disabled={disabled}
              options={
                options.some((item) => item.id === current.id)
                  ? options
                  : [current, ...options]
              }
              value={current}
              loading={users.isFetching || selected.isFetching}
              getOptionLabel={(item) => item.fullName || item.id}
              isOptionEqualToValue={(a, b) => a.id === b.id}
              filterOptions={(items) => items}
              onInputChange={(_, text, reason) => {
                if (reason === "input") setSearch(text);
                else if (reason === "clear") setSearch("");
              }}
              onChange={(_, value) => {
                const selectedId = value?.id || "new";
                setValue(`${path}${prefix}Id`, selectedId, {
                  shouldDirty: true,
                });
                setSearch("");
                setChosen(selectedId);
                applied.current = undefined;
                selectionSnapshot.current = undefined;
                if (selectedId !== "new" && value) {
                  // Fill from the selected option immediately. The detail query may
                  // refresh unchanged fields, but cannot overwrite the user's draft.
                  const initial = savedShipmentContact(
                    value as IShipmentUser,
                    prefix,
                  );
                  selectionSnapshot.current = initial;
                  for (const [key, next] of Object.entries(initial))
                    setValue(`${path}${key}`, next, {
                      shouldDirty: true,
                      shouldValidate: true,
                    });
                }
                if (selectedId === "new") {
                  for (const key of [
                    "Name",
                    "Email",
                    "Phone",
                    "StateId",
                    "StateName",
                    "CityId",
                    "CityName",
                    "Street",
                    "ZipCode",
                    "NationalAddress",
                  ])
                    setValue(`${path}${prefix}${key}`, "");
                  for (const key of ["CountryId", "CountryName", "CountryCode"])
                    setValue(
                      `${path}${prefix}${key}`,
                      local
                        ? key === "CountryId"
                          ? defaultCountry.id
                          : key === "CountryName"
                            ? defaultCountry.name.en
                            : defaultCountryCode
                        : "",
                    );
                }
              }}
              renderInput={(params) => (
                <TextField
                  {...params}
                  fullWidth
                  name={`${path}${prefix}Id`}
                  label={t(
                    prefix === "sender"
                      ? "SELECT_SINGLE_SENDER"
                      : "SELECT_SINGLE_RECEIVER",
                  )}
                  helperText={t("SAVED_CONTACT_HINT")}
                />
              )}
            />
            <ShipmentField
              name={`${path}${prefix}Name`}
              label={t("NAME")}
              icon="heroicons-outline:user"
              className="sm:col-span-2"
              required
              disabled={disabled}
            />
            {phone(
              `${path}${prefix}Phone`,
              `${path}${prefix}PhoneCountry`,
              t("PHONE_NUMBER"),
              true,
            )}
            <ShipmentField
              name={`${path}${prefix}Email`}
              label={t("EMAIL")}
              icon="heroicons-outline:mail"
              disabled={disabled}
            />
          </>
        )}
        {/* <div
          className={`grid grid-cols-1 gap-16 sm:col-span-2 ${showState ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}
        > */}
        <ShipmentGeoField
          prefix={prefix}
          path={path}
          kind="country"
          disabled={disabled}
        />
        {showState && (
          <ShipmentGeoField
            prefix={prefix}
            path={path}
            kind="state"
            disabled={disabled}
          />
        )}
        <ShipmentGeoField
          prefix={prefix}
          path={path}
          kind="city"
          disabled={disabled}
        />
        {/* </div> */}
        <ShipmentField
          name={`${path}${prefix}Street`}
          label={t("STREET")}
          icon="heroicons-outline:location-marker"
          required
          disabled={disabled}
        />
        <ShipmentField
          name={`${path}${prefix}ZipCode`}
          label={t("ZIP_CODE")}
          required={!local}
          disabled={disabled}
        />
        <ShipmentField
          name={`${path}${prefix}NationalAddress`}
          label={t("NATIONAL_ADDRESS")}
          helper={t("SHORT_ADDRESS_FORMAT")}
          icon="heroicons-outline:identification"
          required
          disabled={disabled}
        />
      </div>
    </div>
  );
}
