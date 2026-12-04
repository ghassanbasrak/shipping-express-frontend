import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Paper,
  Typography,
} from "@mui/material";
import { LoadingButton } from "@mui/lab";
import TranslatedTablePagination from "app/shared-components/TranslatedTablePagination";
import { Link, Navigate, useSearchParams, useNavigate } from "react-router-dom";
import {
  storageSubscriptionOperation,
  toStorageSubscriptionOperationTitle,
} from "./Utils";
import { useTranslation } from "react-i18next";
import FusePageCarded from "@fuse/core/FusePageCarded";
import FuseSvgIcon from "@fuse/core/FuseSvgIcon";
import { useAppSelector } from "app/store/hooks";
import { selectUser } from "src/app/auth/user/store/userSlice";
import Currency from "../utils/currencyFormatter";
import {
  useGetStoragePlansQuery,
  useLazyGetStoragePlanQuery,
} from "../storage-app/StorageApi";
import {
  useGetStorageSubscriptionQuery,
  useSubscribeStorageMutation,
  type StorageCheckoutResponse,
} from "./StorageSubscriptionsApi";
import {
  canManageStorage,
  toStorageTypeTitle,
  hasActiveStorageSubscription,
  storageError,
  storagePlanPrice,
  storagePlanTotals,
  storageTaxRate,
  isStoragePlanConfigured,
} from "../storage-app/Utils";
import type IStoragePlan from "../storage-app/models/IStoragePlan";
import StorageGate from "../storage-app/shared/StorageGate";
import StorageHeader from "../storage-app/shared/StorageHeader";
import {
  getHostedCheckoutUrl,
  ownsPayment,
  paymentType,
  paymentMethodType,
  paymentStatus,
  onlinePaymentError,
  toPaymentLanguage,
} from "../payments-app/Utils";
import { isDemoMode } from "src/app/demo/demoMode";
type Pending = StorageCheckoutResponse;
function StorageWorkspace() {
  const user = useAppSelector(selectUser),
    { t, i18n } = useTranslation("storageApp"),
    admin = canManageStorage(user),
    [params] = useSearchParams(),
    navigate = useNavigate();
  const requested = params.get("operation"),
    operation =
      requested === storageSubscriptionOperation.renew ||
      requested === storageSubscriptionOperation.upgrade
        ? requested
        : storageSubscriptionOperation.subscribe;
  const [page, setPage] = useState(0),
    [selected, setSelected] = useState<IStoragePlan>(),
    [error, setError] = useState(""),
    [pending, setPending] = useState<Pending>(),
    [dialog, setDialog] = useState(false),
    [accepted, setAccepted] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const busy = useRef(false),
    mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const plans = useGetStoragePlansQuery(
    {},
    { skip: admin, refetchOnMountOrArgChange: true },
  );
  const subscription = useGetStorageSubscriptionQuery(user.id, {
    skip: admin,
    refetchOnMountOrArgChange: true,
  });
  const [readPlan] = useLazyGetStoragePlanQuery(),
    [subscribe, writing] = useSubscribeStorageMutation(),
    [checking, setChecking] = useState(false);
  const active = hasActiveStorageSubscription(
    subscription.currentData,
    user.id,
  );
  const available = !subscription.isError && !subscription.isFetching;
  const totals = pending?.payment ?? (selected && storagePlanTotals(selected));
  const processing = checking || writing.isLoading || redirecting;
  const checkoutUrl =
    pending &&
    getHostedCheckoutUrl(
      pending.checkoutUrl,
      isDemoMode ? window.location.origin : undefined,
      pending.payment.geideaSessionExpiresAt,
    );
  const eligiblePlans = (
    Array.isArray(plans.currentData) ? plans.currentData : []
  ).filter(
    (plan) =>
      plan.isActive &&
      (operation !== storageSubscriptionOperation.renew ||
        plan.id === subscription.currentData?.planId) &&
      (operation !== storageSubscriptionOperation.upgrade ||
        plan.id !== subscription.currentData?.planId),
  );
  async function confirm() {
    if (
      busy.current ||
      !selected ||
      !available ||
      (active && operation === storageSubscriptionOperation.subscribe) ||
      pending ||
      accepted
    )
      return;
    busy.current = true;
    setChecking(true);
    setError("");
    let posted = false;
    try {
      const [current, currentSubscription] = await Promise.all([
        readPlan(selected.id, false).unwrap(),
        subscription.refetch().unwrap(),
      ]);
      if (
        operation === storageSubscriptionOperation.subscribe &&
        hasActiveStorageSubscription(currentSubscription, user.id)
      )
        throw new Error(t("ALREADY_SUBSCRIBED"));
      if (!mounted.current) return;
      if (
        operation !== storageSubscriptionOperation.subscribe &&
        (!hasActiveStorageSubscription(currentSubscription, user.id) ||
          (operation === storageSubscriptionOperation.renew &&
            currentSubscription.planId !== current.id) ||
          (operation === storageSubscriptionOperation.upgrade &&
            currentSubscription.planId === current.id))
      )
        throw new Error(t("PLAN_CHANGED"));
      if (!current.isActive) throw new Error(t("PLAN_UNAVAILABLE"));
      if (!isStoragePlanConfigured(current))
        throw new Error(t("PLAN_NOT_CONFIGURED"));
      if (
        JSON.stringify([
          current.price,
          current.discountPrice,
          current.durationDays,
          current.features,
          current.storageTypes,
        ]) !==
        JSON.stringify([
          selected.price,
          selected.discountPrice,
          selected.durationDays,
          selected.features,
          selected.storageTypes,
        ])
      ) {
        setSelected(structuredClone(current));
        throw new Error(t("PLAN_CHANGED"));
      }
      posted = true;
      const result = await subscribe({
        planId: current.id,
        operation,
        language: toPaymentLanguage(i18n.resolvedLanguage || i18n.language),
      }).unwrap();
      if (!mounted.current) return;
      setAccepted(true);
      if (
        !ownsPayment(user, result.payment) ||
        !result.payment.id ||
        result.payment.type !== paymentType.storageSubscription ||
        result.payment.storagePlanId !== current.id
      )
        throw new Error(t("PAYMENT_INVALID"));
      // Lock this creation before optional reads/navigation; neither can cause another charge.
      setPending(result);
      if (result.payment.paymentMethodType === paymentMethodType.free) {
        if (
          result.payment.amount !== 0 ||
          result.payment.total !== 0 ||
          result.payment.status !== paymentStatus.confirmed
        )
          throw new Error(t("PAYMENT_INVALID"));
        // Let the result page observe the fresh entitlement query, rather than
        // reading a mutation-invalidated cache promise during renewal.
        navigate(
          "/storage/payment-result?paymentId=" +
            encodeURIComponent(result.payment.id),
          { replace: true },
        );
        setDialog(false);
      } else {
        const url = getHostedCheckoutUrl(
          result.checkoutUrl,
          isDemoMode ? window.location.origin : undefined,
          result.payment.geideaSessionExpiresAt,
        );
        if (!url) throw new Error(t("HOSTED_CHECKOUT_UNAVAILABLE"));
        setRedirecting(true);
        window.location.assign(url);
      }
    } catch (e) {
      setRedirecting(false);
      const status = (e as { status?: string | number }).status;
      if (posted && (status === "NETWORK_ERROR" || Number(status) >= 500)) {
        setAccepted(true);
        setError(t("CHECK_SUBSCRIPTION_HISTORY"));
      } else
        setError(
          onlinePaymentError(
            e,
            storageError(e, t("SAVE_ERROR")),
            t("ONLINE_PAYMENT_UNAVAILABLE"),
          ),
        );
    } finally {
      busy.current = false;
      setChecking(false);
    }
  }
  if (admin) return <Navigate to="/storage/subscriptions" replace />;
  if (active && operation === storageSubscriptionOperation.subscribe)
    return <Navigate to="/storage/subscriptions" replace />;
  if (
    !active &&
    operation !== storageSubscriptionOperation.subscribe &&
    !subscription.isFetching &&
    !subscription.isError
  )
    return <Navigate to="/storage/subscribe" replace />;
  return (
    <FusePageCarded
      header={
        <StorageHeader
          title={t(
            operation === storageSubscriptionOperation.subscribe
              ? "SUBSCRIBE_STORAGE"
              : toStorageSubscriptionOperationTitle(operation),
          )}
          description={t("STORAGE_INTRO")}
          back="/storage/subscriptions"
        />
      }
      content={
        <div className="p-16 sm:p-24 space-y-20" data-testid="storage-home">
          <>
            {error && !dialog && <Alert severity="error">{error}</Alert>}
            {subscription.isError && (
              <Alert
                severity="error"
                action={
                  <Button onClick={() => subscription.refetch()}>
                    {t("RETRY")}
                  </Button>
                }
              >
                {t("LOAD_ERROR")}
              </Alert>
            )}
            {pending && !active && (
              <Alert
                severity="info"
                action={
                  <Button onClick={() => setDialog(true)}>
                    {t("RESUME_CHECKOUT")}
                  </Button>
                }
              >
                {t("CHECKOUT_SAVED")}
              </Alert>
            )}
            <Paper
              elevation={0}
              className="rounded-24 p-24 sm:p-40"
              sx={{ bgcolor: "primary.main", color: "primary.contrastText" }}
            >
              <Typography className="text-28 sm:text-36 font-bold">
                {t("CHOOSE_PLAN")}
              </Typography>
              <Typography
                color="inherit"
                className="mt-12 opacity-90 leading-relaxed"
              >
                {t("NATIVE_SUBSCRIBE_HINT")}
              </Typography>
            </Paper>
            {plans.isError && (
              <Alert
                severity="error"
                action={
                  <Button onClick={() => plans.refetch()}>{t("RETRY")}</Button>
                }
              >
                {t("LOAD_ERROR")}
              </Alert>
            )}
            <div
              className={
                eligiblePlans.length === 1
                  ? "grid grid-cols-1 max-w-xl mx-auto gap-20"
                  : "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-20"
              }
            >
              {eligiblePlans.slice(page * 12, (page + 1) * 12).map((plan) => (
                <Paper
                  key={plan.id}
                  variant="outlined"
                  className="rounded-24 p-24 sm:p-32 flex flex-col gap-20 transition-shadow hover:shadow-lg"
                  data-testid={"storage-plan-" + plan.id}
                >
                  <Typography className="text-18 font-bold">
                    {plan.name}
                  </Typography>
                  <div>
                    {plan.discountPrice != null &&
                      plan.discountPrice < plan.price && (
                        <Typography
                          className="line-through text-13"
                          color="text.secondary"
                        >
                          {Currency(plan.price)}
                        </Typography>
                      )}
                    <Typography className="text-24 font-bold" color="primary">
                      {Currency(storagePlanPrice(plan))}
                    </Typography>
                    <Typography className="text-12" color="text.secondary">
                      {t("DAYS", { count: plan.durationDays })} ·{" "}
                      {t("EXCLUDES_TAX")}
                    </Typography>
                  </div>
                  <div className="flex flex-wrap gap-8">
                    {(plan.storageTypes || []).map((value) => (
                      <Chip
                        key={value}
                        size="small"
                        color="primary"
                        variant="outlined"
                        label={t(toStorageTypeTitle(value))}
                      />
                    ))}
                  </div>
                  <ul className="ps-20 space-y-8 flex-1">
                    {plan.features.map((feature, index) => (
                      <li key={index}>{feature}</li>
                    ))}
                  </ul>
                  {!isStoragePlanConfigured(plan) && (
                    <Alert severity="warning">{t("PLAN_NOT_CONFIGURED")}</Alert>
                  )}
                  <Button
                    variant="contained"
                    color="primary"
                    disabled={
                      !available ||
                      !isStoragePlanConfigured(plan) ||
                      (active &&
                        operation === storageSubscriptionOperation.subscribe) ||
                      !!pending ||
                      accepted ||
                      checking
                    }
                    onClick={() => {
                      setError("");
                      setSelected(structuredClone(plan));
                      setDialog(true);
                    }}
                    data-testid={"subscribe-" + plan.id}
                  >
                    {t(toStorageSubscriptionOperationTitle(operation))}
                  </Button>
                </Paper>
              ))}
            </div>
            {!plans.isFetching && !plans.isError && !eligiblePlans.length && (
              <Alert severity="info">{t("NO_PLANS")}</Alert>
            )}
            <TranslatedTablePagination
              component="div"
              rowsPerPageOptions={[12]}
              count={eligiblePlans.length}
              rowsPerPage={12}
              page={page}
              onPageChange={(_, next) => setPage(next)}
            />
            <Dialog
              open={dialog}
              fullWidth
              maxWidth="sm"
              aria-labelledby="storage-checkout-title"
              PaperProps={{ className: "rounded-24" }}
              onClose={() => {
                if (!processing) setDialog(false);
              }}
            >
              <DialogTitle
                id="storage-checkout-title"
                className="px-24 pt-24 pb-16"
              >
                <span className="flex items-center gap-12">
                  <Box
                    className="flex h-48 w-48 shrink-0 items-center justify-center rounded-16"
                    sx={{
                      bgcolor: "primary.light",
                      color: "primary.contrastText",
                    }}
                  >
                    <FuseSvgIcon size={26}>heroicons-outline:cube</FuseSvgIcon>
                  </Box>
                  <span className="text-20 font-bold">
                    {t("CONFIRM_SUBSCRIPTION")}
                  </span>
                </span>
              </DialogTitle>
              <DialogContent className="px-24 pb-8 space-y-20">
                <div>
                  <Typography className="text-22 font-bold break-words">
                    {selected?.name}
                  </Typography>
                  <div className="flex flex-wrap gap-8 mt-12">
                    <Chip
                      size="small"
                      color="primary"
                      variant="outlined"
                      label={t(toStorageSubscriptionOperationTitle(operation))}
                    />
                    {selected && (
                      <Chip
                        size="small"
                        label={t("DAYS", { count: selected.durationDays })}
                      />
                    )}
                  </div>
                  {!!selected?.storageTypes?.length && (
                    <Typography
                      className="mt-12 text-13 leading-relaxed"
                      color="text.secondary"
                    >
                      {t("ALLOWED_STORAGE_TYPES")}:{" "}
                      {selected.storageTypes
                        .map((value) => t(toStorageTypeTitle(value)))
                        .join(" · ")}
                    </Typography>
                  )}
                </div>
                <Paper
                  variant="outlined"
                  className="rounded-20 overflow-hidden"
                >
                  <div className="p-20">
                    <Typography className="font-semibold mb-16">
                      {t("PAYMENT_SUMMARY")}
                    </Typography>
                    <dl className="m-0 space-y-16">
                      <div className="flex items-start justify-between gap-16">
                        <Typography component="dt" color="text.secondary">
                          {t("SUBSCRIPTION_AMOUNT")}
                        </Typography>
                        <Typography
                          component="dd"
                          className="m-0 text-end font-semibold tabular-nums"
                          data-testid="subscription-amount"
                        >
                          {selected &&
                            selected.price > storagePlanPrice(selected) && (
                              <span className="block text-12 font-normal line-through opacity-60">
                                {Currency(selected.price)}
                              </span>
                            )}
                          {totals && Currency(totals.amount)}
                        </Typography>
                      </div>
                      <div className="flex items-start justify-between gap-16">
                        <Typography component="dt" color="text.secondary">
                          {t("SUBSCRIPTION_VAT", { rate: storageTaxRate })}
                        </Typography>
                        <Typography
                          component="dd"
                          className="m-0 text-end font-semibold tabular-nums"
                          data-testid="subscription-tax"
                        >
                          {totals && Currency(totals.taxTotal)}
                        </Typography>
                      </div>
                    </dl>
                  </div>
                  <Box
                    className="flex items-center justify-between gap-16 px-20 py-20 border-t"
                    sx={{ bgcolor: "action.hover", borderColor: "divider" }}
                  >
                    <Typography className="font-semibold">
                      {t("CHECKOUT_TOTAL")}
                    </Typography>
                    <Typography
                      className="text-20 sm:text-24 font-bold text-end tabular-nums whitespace-nowrap shrink-0"
                      color="primary"
                      data-testid="subscription-total"
                    >
                      {totals && Currency(totals.total)}
                    </Typography>
                  </Box>
                </Paper>
                <Typography
                  className="text-13 leading-relaxed"
                  color="text.secondary"
                >
                  {t(
                    totals?.total === 0
                      ? "FREE_SUBSCRIPTION_HINT"
                      : "SUBSCRIPTION_PAYMENT_HINT",
                  )}
                </Typography>
                {error && <Alert severity="error">{error}</Alert>}
                {pending && error && (
                  <Button
                    component={Link}
                    to={
                      "/storage/payment-result?paymentId=" +
                      encodeURIComponent(pending.payment.id)
                    }
                    color="primary"
                    variant="outlined"
                  >
                    {t("RETRY_VERIFICATION")}
                  </Button>
                )}
              </DialogContent>
              <DialogActions className="px-24 pt-16 pb-24 flex-col-reverse sm:flex-row gap-12">
                <Button
                  variant="outlined"
                  color="primary"
                  className="w-full sm:w-auto m-0"
                  disabled={processing}
                  onClick={() => setDialog(false)}
                >
                  {t(pending ? "CLOSE" : "CANCEL")}
                </Button>
                <LoadingButton
                  variant="contained"
                  color="primary"
                  className="w-full sm:w-auto m-0 min-h-44"
                  loading={processing}
                  disabled={pending ? !checkoutUrl : !available || accepted}
                  onClick={() => {
                    if (pending) {
                      if (checkoutUrl) {
                        setError("");
                        setRedirecting(true);
                        window.location.assign(checkoutUrl);
                      } else setError(t("HOSTED_CHECKOUT_UNAVAILABLE"));
                    } else void confirm();
                  }}
                  data-testid="confirm-storage-subscription"
                >
                  {t(
                    redirecting
                      ? "REDIRECTING_PAYMENT"
                      : totals?.total === 0
                        ? "ACTIVATE_SUBSCRIPTION"
                        : "PAY_SUBSCRIPTION_TOTAL",
                    {
                      total: totals && Currency(totals.total),
                    },
                  )}
                </LoadingButton>
              </DialogActions>
            </Dialog>
          </>
        </div>
      }
      scroll="normal"
    />
  );
}
export default function SubscribeStorage() {
  const [params] = useSearchParams(),
    user = useAppSelector(selectUser);
  return (
    <StorageGate>
      <StorageWorkspace
        key={
          user.id +
          ":" +
          (params.get("operation") || storageSubscriptionOperation.subscribe)
        }
      />
    </StorageGate>
  );
}
