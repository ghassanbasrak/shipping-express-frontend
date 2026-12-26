import { getApiErrorMessage } from "src/app/main/utils/apiErrorMessage";
import FeatureHeader, {
  FeatureHeaderRow,
  FeatureHeaderHeading,
  FeatureHeaderActions,
} from "app/shared-components/feature-header/FeatureHeader";
import { Alert, Typography } from "@mui/material";
import { useEffect, useState } from "react";
import { useTheme } from "@mui/material/styles";
import { LoadingButton } from "@mui/lab";

import { Link, useNavigate, useParams } from "react-router-dom";
import { useFormContext } from "react-hook-form";
import { useTranslation } from "react-i18next";
import FuseSvgIcon from "@fuse/core/FuseSvgIcon";
import Icon from "app/shared-components/Icon";
import AlertDialog from "app/shared-components/alert-dialog/AlertDialog";
import { openDialog } from "@fuse/core/FuseDialog/fuseDialogSlice";
import { showMessage } from "@fuse/core/FuseMessage/fuseMessageSlice";
import { useAppDispatch, useAppSelector } from "app/store/hooks";
import { selectUser } from "src/app/auth/user/store/userSlice";
import { hasOperationPermission } from "src/app/auth/permissions";
import { couponsPath, toCouponSaveValues } from "../Utils";
import ICoupon from "../models/ICoupon";
import {
  useCreateCouponMutation,
  useUpdateCouponMutation,
} from "../CouponsApi";

function CouponHeader() {
  const { t } = useTranslation("couponsApp");
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { shippingCompanyId = "all", userId = "all" } = useParams();
  const listPath = couponsPath(shippingCompanyId, userId);
  const user = useAppSelector(selectUser);
  const { watch, handleSubmit, setValue, formState } =
    useFormContext<ICoupon>();
  const { id, code, isActive } = watch();
  const [saveError, setSaveError] = useState("");
  useEffect(() => setSaveError(""), [id, shippingCompanyId, userId]);
  const [createCoupon, creating] = useCreateCouponMutation();
  const [updateCoupon, updating] = useUpdateCouponMutation();
  const [changeActive, toggling] = useUpdateCouponMutation();
  const canEdit = hasOperationPermission(
    "coupons",
    id ? "update" : "create",
    user,
  );
  const busy = creating.isLoading || updating.isLoading || toggling.isLoading;

  const handleSaveCoupon = handleSubmit(async (values) => {
    if (!canEdit) return;
    const input = toCouponSaveValues(values);
    if (id && !values.expiresAt && !formState.dirtyFields.expiresAt)
      delete input.expiresAt;
    setSaveError("");
    try {
      await (id ? updateCoupon(input) : createCoupon(input)).unwrap();
      dispatch(
        showMessage({
          message: t("COUPON_SAVED_SUCCESSFULLY"),
          variant: "success",
        }),
      );
      navigate(listPath);
    } catch (submissionError) {
      setSaveError(
        getApiErrorMessage(
          submissionError,
          t(
            id
              ? "SOMETHING_WENT_WRONG_WHEN_SAVE_COUPON"
              : "SOMETHING_WENT_WRONG_WHEN_ADD_COUPON",
          ),
        ),
      );
      dispatch(
        showMessage({
          message: getApiErrorMessage(
            submissionError,
            t(
              id
                ? "SOMETHING_WENT_WRONG_WHEN_SAVE_COUPON"
                : "SOMETHING_WENT_WRONG_WHEN_ADD_COUPON",
            ),
          ),
          variant: "error",
        }),
      );
    }
  });

  function handleChangeActive() {
    if (!hasOperationPermission("coupons", "update", user)) return;
    const nextActive = !isActive;
    dispatch(
      openDialog({
        children: (
          <AlertDialog
            title={t(`${nextActive ? "ACTIVATE" : "DEACTIVATE"}_COUPON_TITLE`)}
            message={`${t(`${nextActive ? "ACTIVATE" : "DEACTIVATE"}_COUPON_MESSAGE`)} "${code}"`}
            onSubmit={async () => {
              try {
                await changeActive({ id, isActive: nextActive }).unwrap();
                setValue("isActive", nextActive, { shouldDirty: false });
                dispatch(
                  showMessage({
                    message: t(
                      `COUPON_${nextActive ? "ACTIVATED" : "DEACTIVATED"}_SUCCESSFULLY`,
                    ),
                    variant: "success",
                  }),
                );
              } catch (submissionError) {
                dispatch(
                  showMessage({
                    message: getApiErrorMessage(
                      submissionError,
                      t(
                        `SOMETHING_WENT_WRONG_WHEN_${nextActive ? "ACTIVATE" : "DEACTIVATE"}_COUPON`,
                      ),
                    ),
                    variant: "error",
                  }),
                );
              }
            }}
          />
        ),
      }),
    );
  }

  return (
    <FeatureHeader>
      <div className="flex items-center justify-between gap-8 min-w-0">
        <Typography
          className="flex items-center self-start gap-4 text-12 font-medium hover:underline"
          component={Link}
          role="button"
          to={listPath}
          color="inherit"
        >
          <FuseSvgIcon size={20}>
            {theme.direction === "ltr"
              ? "heroicons-outline:arrow-sm-left"
              : "heroicons-outline:arrow-sm-right"}
          </FuseSvgIcon>
          <span className="flex mx-4 font-medium">{t("COUPONS")}</span>
        </Typography>
      </div>
      <FeatureHeaderRow>
        <div className="flex-1 min-w-0">
          <FeatureHeaderHeading feature="coupons-app">
            {t(id ? "EDIT_COUPON" : "ADD_NEW_COUPON")}
          </FeatureHeaderHeading>
          <div className="flex flex-wrap items-center gap-8 mt-8 sm:ps-[72px]">
            <Typography
              color="text.secondary"
              variant="caption"
              className="text-13 leading-relaxed [overflow-wrap:anywhere]"
            >
              {code}
            </Typography>
          </div>
        </div>
        <FeatureHeaderActions>
          {id && canEdit && (
            <>
              <LoadingButton
                className="rounded-[10px] shadow-none whitespace-nowrap min-h-44"
                variant="outlined"
                color={isActive ? "error" : "success"}
                onClick={handleChangeActive}
                loading={toggling.isLoading}
                disabled={busy}
                startIcon={
                  <Icon
                    type="fa6"
                    name={isActive ? "FaRegCircleXmark" : "FaRegCircleCheck"}
                    size="1em"
                  />
                }
                data-testid="toggle-coupon"
              >
                {t(isActive ? "DEACTIVATE" : "ACTIVATE")}
              </LoadingButton>
            </>
          )}
          {canEdit && (
            <>
              <LoadingButton
                className="rounded-[10px] shadow-none whitespace-nowrap min-h-44"
                variant="contained"
                color="secondary"
                onClick={() => handleSaveCoupon()}
                loading={creating.isLoading || updating.isLoading}
                disabled={busy || Boolean(id && !formState.isDirty)}
                loadingPosition="start"
                startIcon={<Icon type="fa6" name="FaFloppyDisk" size="0.8em" />}
                data-testid="save-coupon"
              >
                {t(id ? "SAVE_COUPON" : "ADD_COUPON")}
              </LoadingButton>
            </>
          )}
        </FeatureHeaderActions>
      </FeatureHeaderRow>
      {saveError && <Alert severity="error">{saveError}</Alert>}
    </FeatureHeader>
  );
}
export default CouponHeader;
