import { useEffect, useRef } from "react";
import {
  Alert,
  Autocomplete,
  Button,
  IconButton,
  Paper,
  TextField,
  Typography,
} from "@mui/material";
import { Link } from "react-router-dom";
import { useFieldArray, useFormContext } from "react-hook-form";
import { useTranslation } from "react-i18next";
import FuseSvgIcon from "@fuse/core/FuseSvgIcon";
import { useAppSelector } from "app/store/hooks";
import { selectUser } from "src/app/auth/user/store/userSlice";
import {
  useGetWarehousesQuery,
  useGetStorageProductsQuery,
} from "../../../storage-app/StorageApi";
import useMerchantStorageAccess from "../../../storage-subscriptions-app/hooks/useMerchantStorageAccess";
import WarehouseMap from "../../../storage-app/shared/WarehouseMap";
import type { ShipmentFormValues } from "../../models/ShipmentSchema";
import { shipmentWarehouseSnapshot, warehouseSenderValues } from "../../Utils";
import ShipmentChoiceTile from "../components/ShipmentChoiceTile";
import ShipmentField from "../components/ShipmentField";
export default function WarehouseFulfillment({
  disabled = false,
  completed = [],
}: {
  disabled?: boolean;
  completed?: string[];
}) {
  const user = useAppSelector(selectUser),
    { t } = useTranslation("storageApp"),
    {
      control,
      watch,
      setValue,
      getValues,
      trigger,
      formState: { errors },
    } = useFormContext<ShipmentFormValues>();
  const form = watch(),
    source = form.fulfillmentSource || "external",
    isWarehouse = source === "warehouse";
  const { enabled, active, query: subscription } = useMerchantStorageAccess();
  const warehouses = useGetWarehousesQuery(
    {},
    { skip: !active || !isWarehouse },
  );
  const products = useGetStorageProductsQuery(
    { warehouseId: form.warehouseId, userId: user.id },
    {
      skip: !active || !isWarehouse || !form.warehouseId,
      refetchOnMountOrArgChange: true,
    },
  );
  const { fields, append, remove } = useFieldArray({
    name: "warehouseItems",
    control,
    keyName: "formKey",
  });
  const externalSender = useRef<Partial<ShipmentFormValues>>();
  const appliedPickup = useRef<string>();
  useEffect(() => {
    const current = subscription.currentData;
    setValue(
      "storageSubscription",
      active && current?.userId === user.id
        ? {
            id: current.id,
            userId: current.userId,
            status: current.status,
            startsAt: current.startsAt,
            endsAt: current.endsAt,
          }
        : undefined,
      { shouldValidate: isWarehouse },
    );
  }, [active, subscription.currentData, user.id, setValue, isWarehouse]);
  useEffect(() => {
    if (!isWarehouse) {
      appliedPickup.current = undefined;
      return;
    }
    if (warehouses.isFetching || warehouses.isError) return;
    const warehouse = warehouses.currentData?.find(
      (row) => row.id === form.warehouseId,
    );
    const signature = JSON.stringify([
      warehouse?.id,
      warehouse?.name,
      warehouse?.pickup,
    ]);
    if (appliedPickup.current === signature) return;
    appliedPickup.current = signature;
    setValue(
      "warehouse",
      warehouse ? shipmentWarehouseSnapshot(warehouse) : undefined,
    );
    for (const [key, value] of Object.entries(warehouseSenderValues(warehouse)))
      setValue(key as keyof ShipmentFormValues, value as never, {
        shouldValidate: !!warehouse,
      });
    if (warehouse) void trigger("warehouseId");
  }, [
    isWarehouse,
    warehouses.currentData,
    warehouses.isFetching,
    warehouses.isError,
    form.warehouseId,
    setValue,
    trigger,
  ]);
  useEffect(() => {
    if (!Array.isArray(products.currentData)) return;
    getValues("warehouseItems")?.forEach((item, index) => {
      const product = products.currentData.find(
        (row) =>
          row.id === item.productId &&
          row.userId === user.id &&
          row.warehouseId === form.warehouseId,
      );
      if (JSON.stringify(item.product) !== JSON.stringify(product))
        setValue(
          `warehouseItems.${index}.product`,
          product
            ? {
                id: product.id,
                userId: product.userId,
                warehouseId: product.warehouseId,
                sku: product.sku,
                name: product.name,
                unitPrice: product.unitPrice,
                storageType: product.storageType,
                quantity: product.quantity,
              }
            : undefined,
          { shouldValidate: true },
        );
    });
  }, [products.currentData, user.id, form.warehouseId, setValue, getValues]);
  if (!enabled || (!active && !isWarehouse)) return null;
  const warehouse = warehouses.currentData?.find(
      (row) => row.id === form.warehouseId,
    ),
    inventory = (products.currentData || []).filter(
      (row) => row.userId === user.id && row.warehouseId === form.warehouseId,
    );
  const pending = (form.receivers || []).filter(
    (receiver) => !completed.includes(receiver.key),
  ).length;
  function chooseSource(value: "external" | "warehouse") {
    if (disabled || value === source) return;
    if (value === "warehouse" && !active) return;
    if (value === "warehouse") {
      externalSender.current = structuredClone(
        Object.fromEntries(
          Object.entries(getValues()).filter(([key]) =>
            key.startsWith("sender"),
          ),
        ),
      );
    } else {
      for (const [key, value] of Object.entries(externalSender.current || {}))
        setValue(key as keyof ShipmentFormValues, value as never, {
          shouldValidate: true,
        });
    }
    setValue("fulfillmentSource", value, {
      shouldDirty: true,
      shouldValidate: true,
    });
  }
  return (
    <div className="space-y-16" data-testid="warehouse-fulfillment">
      <Typography className="text-16 font-semibold">
        {t("FULFILLMENT_SOURCE")}
      </Typography>
      {subscription.isError && (
        <Alert
          severity="error"
          action={
            <Button onClick={() => subscription.refetch()}>{t("RETRY")}</Button>
          }
        >
          {t("LOAD_ERROR")}
        </Alert>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-12">
        <ShipmentChoiceTile
          title={t("EXTERNAL_SOURCE")}
          hint={t("EXTERNAL_SOURCE_HINT")}
          icon="heroicons-outline:truck"
          active={!isWarehouse}
          disabled={disabled}
          testId="fulfillment-external"
          onClick={() => chooseSource("external")}
        />
        {active && (
          <ShipmentChoiceTile
            title={t("WAREHOUSE_SOURCE")}
            hint={t("WAREHOUSE_SOURCE_HINT")}
            icon="heroicons-outline:cube"
            active={isWarehouse}
            disabled={disabled || !active}
            testId="fulfillment-warehouse"
            onClick={() => chooseSource("warehouse")}
          />
        )}
      </div>
      {!active && (
        <Alert
          severity="info"
          action={
            <Button component={Link} to="/storage" target="_blank">
              {t("VIEW_PLANS")}
            </Button>
          }
        >
          {t(
            subscription.isFetching
              ? "SUBSCRIPTION_CHECK"
              : "SUBSCRIPTION_REQUIRED",
          )}
        </Alert>
      )}
      {isWarehouse && active && (
        <>
          {(warehouses.isError || products.isError) && (
            <Alert
              severity="error"
              action={
                <Button
                  onClick={() => {
                    if (warehouses.isError) void warehouses.refetch();
                    if (products.isError) void products.refetch();
                  }}
                >
                  {t("RETRY")}
                </Button>
              }
            >
              {t("LOAD_ERROR")}
            </Alert>
          )}
          <Autocomplete
            options={warehouses.currentData || []}
            value={warehouse || null}
            loading={warehouses.isFetching}
            disabled={disabled || !active}
            getOptionLabel={(row) => row.name}
            isOptionEqualToValue={(a, b) => a.id === b.id}
            onChange={(_, value) => {
              setValue("warehouseId", value?.id || "", {
                shouldDirty: true,
                shouldValidate: true,
              });
              setValue("warehouseItems", []);
              setValue(
                "warehouse",
                value ? shipmentWarehouseSnapshot(value) : undefined,
              );
            }}
            renderInput={(params) => (
              <TextField
                {...params}
                name="shipmentWarehouseId"
                required
                label={t("WAREHOUSE")}
                error={!!errors.warehouseId}
                helperText={errors.warehouseId?.message}
              />
            )}
          />
          {warehouse && (
            <Paper variant="outlined" className="p-16 rounded-12 space-y-12">
              <Typography>{warehouse.pickup?.street}</Typography>
              <WarehouseMap address={warehouse.mapAddress} />
              <Typography className="text-13" color="text.secondary">
                {t("AUTOMATIC_PICKUP_HINT")}
              </Typography>
            </Paper>
          )}
          <Paper variant="outlined" className="rounded-16 overflow-hidden">
            <div className="p-20 border-b-1 flex flex-col sm:flex-row sm:items-center gap-16">
              <div className="flex items-start gap-12 flex-1 min-w-0">
                <FuseSvgIcon className="text-primary mt-4" size={28}>
                  heroicons-outline:cube
                </FuseSvgIcon>
                <div>
                  <Typography component="h3" className="text-18 font-bold">
                    {t("SHIPMENT_PRODUCTS_TITLE")}
                  </Typography>
                  <Typography className="text-13 mt-4" color="text.secondary">
                    {t("SHIPMENT_PRODUCTS_DESCRIPTION")}
                  </Typography>
                </div>
              </div>
              <Button
                variant="contained"
                color="primary"
                className="rounded-8 shadow-none shrink-0"
                startIcon={
                  <FuseSvgIcon size={20}>heroicons-outline:plus</FuseSvgIcon>
                }
                disabled={
                  disabled ||
                  !active ||
                  !form.warehouseId ||
                  products.isFetching ||
                  products.isError ||
                  !inventory.some((row) => row.quantity > 0)
                }
                onClick={() => append({ productId: "", quantity: 1 })}
                data-testid="add-warehouse-product"
              >
                {t("ADD_PRODUCT")}
              </Button>
            </div>
            <div className="p-20 space-y-16">
              {!fields.length && (
                <div
                  className="rounded-12 border-2 border-dashed p-24 text-center"
                  data-testid="warehouse-products-empty"
                >
                  <Typography className="font-semibold">
                    {t("NO_SHIPMENT_PRODUCTS")}
                  </Typography>
                  <Typography className="text-13 mt-8" color="text.secondary">
                    {t(
                      !form.warehouseId
                        ? "SELECT_WAREHOUSE_FIRST"
                        : products.isFetching
                          ? "LOADING"
                          : !inventory.some((row) => row.quantity > 0)
                            ? "NO_AVAILABLE_STOCK"
                            : "ADD_SHIPMENT_PRODUCTS_HINT",
                    )}
                  </Typography>
                </div>
              )}
              <Alert severity="info">
                {t("SHIPMENT_STOCK_HINT")}{" "}
                {t("RECEIVERS_COUNT", { count: pending })}
              </Alert>
              {fields.map((field, index) => {
                const item = form.warehouseItems?.[index] || {
                    productId: "",
                    quantity: 1,
                  },
                  current =
                    inventory.find((row) => row.id === item.productId) ||
                    item.product;
                return (
                  <Paper
                    key={field.formKey}
                    variant="outlined"
                    className="p-16 rounded-12 space-y-12"
                  >
                    <Typography
                      className="text-13 font-semibold"
                      color="text.secondary"
                    >
                      {t("SHIPMENT_PRODUCT_NUMBER", { number: index + 1 })}
                    </Typography>
                    <div className="flex items-start gap-12">
                      <Autocomplete
                        className="min-w-0 flex-1"
                        value={current || null}
                        options={
                          current &&
                          !inventory.some((row) => row.id === current.id)
                            ? [current, ...inventory]
                            : inventory
                        }
                        disabled={
                          disabled ||
                          !active ||
                          products.isFetching ||
                          products.isError
                        }
                        getOptionLabel={(row) =>
                          [row.sku, row.name].filter(Boolean).join(" / ")
                        }
                        isOptionEqualToValue={(a, b) => a.id === b.id}
                        getOptionDisabled={(row) =>
                          form.warehouseItems?.some(
                            (selected, other) =>
                              other !== index && selected.productId === row.id,
                          ) ||
                          !inventory.some(
                            (product) =>
                              product.id === row.id && product.quantity > 0,
                          )
                        }
                        onChange={(_, value) =>
                          setValue(
                            `warehouseItems.${index}`,
                            {
                              productId: value?.id || "",
                              quantity: item.quantity,
                              product: value || undefined,
                            },
                            { shouldDirty: true, shouldValidate: true },
                          )
                        }
                        renderInput={(params) => (
                          <TextField
                            {...params}
                            name={`warehouseItems.${index}.productId`}
                            required
                            label={t("CHOOSE_PRODUCT")}
                            error={!!errors.warehouseItems?.[index]?.productId}
                            helperText={
                              errors.warehouseItems?.[index]?.productId?.message
                            }
                          />
                        )}
                      />
                      <IconButton
                        color="error"
                        aria-label={t("REMOVE")}
                        disabled={disabled}
                        onClick={() => remove(index)}
                      >
                        <FuseSvgIcon size={20}>
                          heroicons-outline:trash
                        </FuseSvgIcon>
                      </IconButton>
                    </div>
                    <ShipmentField
                      name={`warehouseItems.${index}.quantity`}
                      label={t("QUANTITY")}
                      type="number"
                      required
                      disabled={disabled || !active}
                    />
                    {current && (
                      <Typography
                        className="text-13"
                        color={
                          item.quantity * pending >
                          (inventory.find((row) => row.id === current.id)
                            ?.quantity || 0)
                            ? "error"
                            : "text.secondary"
                        }
                      >
                        {t("AVAILABLE")}:{" "}
                        {inventory.find((row) => row.id === current.id)
                          ?.quantity || 0}{" "}
                        |{" "}
                        {t("STOCK_TOTAL_REQUIRED", {
                          count: item.quantity * pending,
                        })}
                      </Typography>
                    )}
                  </Paper>
                );
              })}
              {(errors.warehouseItems?.message ||
                errors.warehouseItems?.root?.message) && (
                <Alert severity="error">
                  {errors.warehouseItems.message ||
                    errors.warehouseItems.root.message}
                </Alert>
              )}
              <div className="flex flex-wrap gap-12">
                <Button
                  variant="outlined"
                  color="primary"
                  disabled={disabled || !form.warehouseId}
                  onClick={() => products.refetch()}
                >
                  {t("STOCK_REFRESH")}
                </Button>
              </div>
            </div>
          </Paper>
        </>
      )}
    </div>
  );
}
