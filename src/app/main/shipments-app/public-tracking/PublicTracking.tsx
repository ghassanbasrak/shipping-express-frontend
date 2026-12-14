import { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Chip,
  CircularProgress,
  InputAdornment,
  TextField,
} from "@mui/material";
import {
  CheckCircleOutline,
  LocalShippingOutlined,
  RefreshRounded,
  SearchRounded,
  Inventory2Outlined,
  ScheduleRounded,
} from "@mui/icons-material";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import LanguageSwitcher from "app/theme-layouts/shared-components/LanguageSwitcher";
import { privacyPolicyUrl } from "app/configs/publicLinks";
import { useGetPublicShipmentTrackingQuery } from "../ShipmentsApi";
import {
  isTrackingAwb,
  normalizeTrackingAwb,
  publicTrackingEventType,
  shipmentStatus,
  toPublicTrackingEventTypeColor,
  toPublicTrackingEventTypeTitle,
  toShipmentStatusColor,
  toShipmentStatusTitle,
} from "../Utils";

export default function PublicTracking() {
  const { t, i18n } = useTranslation("shipmentsApp");
  const { shipmentId, trackingNumber: legacyAwb } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const awb = normalizeTrackingAwb(legacyAwb || params.get("awb") || "");
  const [draft, setDraft] = useState(awb);
  const [submitted, setSubmitted] = useState(false);
  useEffect(() => {
    setDraft(awb);
    setSubmitted(false);
  }, [awb]);
  const valid =
    isTrackingAwb(awb) &&
    (!shipmentId || /^[a-f0-9]{24}$/i.test(shipmentId)) &&
    params.getAll("awb").length <= 1;
  const query = useGetPublicShipmentTrackingQuery(
    { shipmentId, trackingNumber: awb },
    { skip: !valid, refetchOnMountOrArgChange: true },
  );
  const response = query.currentData;
  const data =
    valid &&
    !query.isError &&
    response?.trackingNumber === awb &&
    typeof response.shippingCompanyName === "string" &&
    typeof response.status === "string"
      ? response
      : undefined;
  const knownStatus =
    data && Object.values(shipmentStatus).includes(data.status);
  const notFound =
    query.isError && "status" in query.error && query.error.status === 404;
  const events = Array.isArray(data?.events)
    ? data.events.filter((event) => event && typeof event.type === "string")
    : [];
  const invalid =
    (submitted || !!awb) && !isTrackingAwb(normalizeTrackingAwb(draft));
  const formatDate = (value?: string) => {
    const date = value ? new Date(value) : null;
    return date && Number.isFinite(date.getTime())
      ? new Intl.DateTimeFormat(
          i18n.language.startsWith("ar") ? "ar-SA-u-ca-gregory" : "en-GB",
          { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Riyadh" },
        ).format(date)
      : t("TRACK_DATE_UNAVAILABLE");
  };
  return (
    <div
      className="min-h-screen w-full bg-brand-purple-25 text-brand-purple-900"
      dir={i18n.dir()}
    >
      <div className="mx-auto max-w-[1160px] px-16 pt-16 sm:px-32 sm:pt-24">
        <div className="mb-20 flex items-center justify-between gap-20 sm:mb-24 [&>img]:h-40 [&>img]:max-w-[148px] [&>img]:object-contain sm:[&>img]:h-48 sm:[&>img]:max-w-[180px]">
          <img
            src="/brand/logos/ashamco-ar-primary.svg"
            alt="Ashamco Express"
            width="180"
            height="48"
          />
          <LanguageSwitcher />
        </div>
        <section
          className="relative overflow-hidden rounded-[22px] bg-[linear-gradient(115deg,#211236,#4c2876)] px-[18px] py-28 text-center text-white sm:rounded-28 sm:px-48 sm:pt-44 sm:pb-36 before:pointer-events-none before:absolute before:top-[-150px] before:[inset-inline-start:-120px] before:h-[280px] before:w-[280px] before:rounded-full before:border-[48px] before:border-[#ffffff05] before:content-[''] [&>h1]:mt-12 [&>h1]:mb-8 [&>h1]:text-[clamp(28px,4vw,42px)] [&>h1]:font-extrabold [&>h1]:leading-[1.5] [&>p]:mx-auto [&>p]:mb-24 [&>p]:max-w-[650px] [&>p]:text-13 [&>p]:leading-[1.9] [&>p]:text-[#e3d9ef] sm:[&>p]:text-15"
          aria-labelledby="tracking-title"
        >
          <span className="inline-flex items-center gap-8 text-13 font-semibold text-brand-mint-300">
            <LocalShippingOutlined fontSize="small" />{" "}
            {t("TRACK_PUBLIC_SERVICE")}
          </span>
          <h1 id="tracking-title">{t("PUBLIC_TRACKING_TITLE")}</h1>
          <p>{t("TRACK_SEARCH_HINT")}</p>
          <form
            className="mx-auto flex max-w-[720px] flex-col items-start gap-12 rounded-[18px] bg-white p-12 text-start sm:flex-row sm:p-16 [&_.MuiOutlinedInput-root]:rounded-[10px] [&_.MuiOutlinedInput-root]:bg-white [&_.MuiOutlinedInput-root]:text-brand-purple-900 [&_.MuiInputLabel-root]:text-brand-muted [&_.MuiInputAdornment-root]:text-brand-muted"
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              setSubmitted(true);
              const value = normalizeTrackingAwb(draft);
              if (!isTrackingAwb(value)) return;
              if (value === awb && !shipmentId && valid) void query.refetch();
              else navigate(`/tracking/?awb=${encodeURIComponent(value)}`);
            }}
          >
            <TextField
              label={t("TRACKING_NUMBER")}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              error={invalid}
              helperText={invalid ? t("TRACK_AWB_INVALID") : undefined}
              fullWidth
              autoComplete="off"
              inputProps={{ dir: "ltr", maxLength: 80 }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchRounded />
                  </InputAdornment>
                ),
              }}
            />
            <Button
              type="submit"
              variant="contained"
              disabled={query.isFetching}
              className="!min-h-48 w-full shrink-0 !rounded-[10px] !bg-brand-mint-400 !px-[30px] !font-bold !text-brand-purple-900 !shadow-none hover:!bg-brand-mint-300 sm:!min-h-56 sm:w-auto [&.Mui-disabled]:!bg-brand-mint-100 [&.Mui-disabled]:!text-brand-muted"
            >
              {t("TRACK_SEARCH")}
            </Button>
          </form>
          {/* <span className="mt-16 block text-12 text-[#dbcee8]">
            {t("TRACK_NO_SIGN_IN")}
          </span> */}
        </section>
        <div
          className="pt-20 sm:pt-28"
          aria-live="polite"
          aria-busy={query.isFetching}
        >
          {query.isFetching && (
            <div
              className="flex items-center justify-center gap-12 pt-12 pb-24 text-brand-muted"
              role="status"
            >
              <CircularProgress size={24} />
              <span>{t("PUBLIC_TRACKING_LOADING")}</span>
            </div>
          )}
          {!valid && !!awb && (
            <Alert severity="warning">{t("TRACK_AWB_INVALID")}</Alert>
          )}
          {valid && query.isError && (
            <Alert
              severity={notFound ? "info" : "warning"}
              action={
                !notFound ? (
                  <Button onClick={() => void query.refetch()}>
                    {t("RETRY")}
                  </Button>
                ) : undefined
              }
            >
              {t(notFound ? "TRACK_NOT_FOUND" : "TRACK_SERVICE_ERROR")}
            </Alert>
          )}
          {valid &&
            !query.isFetching &&
            !query.isError &&
            response &&
            !data && (
              <Alert severity="warning">{t("TRACK_SERVICE_ERROR")}</Alert>
            )}
          {data && (
            <div
              className="grid grid-cols-1 items-start gap-16 md:grid-cols-[minmax(0,0.82fr)_minmax(0,1.3fr)] sm:gap-24"
              data-testid="public-tracking-result"
            >
              <section
                className="min-w-0 rounded-[18px] border border-brand-line bg-white p-[22px] shadow-[0_10px_40px_#3a1f5d05] sm:rounded-[22px] sm:p-28 [&>h2]:mt-24 [&>h2]:mb-8 [&>h2]:text-12 [&>h2]:font-normal [&>h2]:text-brand-muted [&>.MuiChip-root]:h-auto [&>.MuiChip-root]:min-h-32 [&>.MuiChip-root]:max-w-full [&_.MuiChip-label]:whitespace-normal [&_.MuiChip-label]:py-6 [&>.MuiButton-root]:min-h-44 [&>.MuiButton-root]:w-full [&>.MuiButton-root]:rounded-[10px]"
                aria-labelledby="tracking-status-title"
              >
                <div className="flex items-center gap-12 font-bold leading-[1.6] [&_h2]:m-0 [&_h2]:text-18 [&_h2]:font-bold [&_p]:mt-4 [&_p]:text-12 [&_p]:font-normal [&_p]:text-brand-muted">
                  <span className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-12 bg-brand-purple-50 text-brand-purple-600">
                    <LocalShippingOutlined />
                  </span>
                  <span>{t("TRACK_SHIPMENT_OVERVIEW")}</span>
                </div>
                <div className="mt-28 mb-[22px] flex items-center gap-12 [overflow-wrap:anywhere] [&>img]:h-[42px] [&>img]:w-64 [&>img]:object-contain">
                  {data.shippingCompanyLogoUrl?.startsWith("https://") && (
                    <img
                      src={data.shippingCompanyLogoUrl}
                      alt={data.shippingCompanyName}
                      onError={(event) => {
                        event.currentTarget.hidden = true;
                      }}
                    />
                  )}
                  <strong>{data.shippingCompanyName}</strong>
                </div>
                <span className="block text-12 text-brand-muted">
                  {t("TRACKING_NUMBER")}
                </span>
                <bdi
                  className="mt-6 block text-[22px] font-extrabold leading-[1.5] [overflow-wrap:anywhere] sm:text-[25px]"
                  dir="ltr"
                >
                  {data.trackingNumber}
                </bdi>
                <h2 id="tracking-status-title">{t("TRACK_CURRENT_STATUS")}</h2>
                <Chip
                  className={
                    knownStatus ? toShipmentStatusColor(data.status) : undefined
                  }
                  label={t(
                    knownStatus
                      ? toShipmentStatusTitle(data.status)
                      : "TRACK_STATUS_UNKNOWN",
                  )}
                />
                <div className="mt-24 flex items-start gap-10 border-t border-[#eee9f4] py-24 text-12 text-brand-muted [&_strong]:mt-[5px] [&_strong]:block [&_strong]:font-medium [&_strong]:leading-[1.8] [&_strong]:text-[#282334]">
                  <ScheduleRounded fontSize="small" />
                  <div>
                    <span>{t("PUBLIC_TRACKING_UPDATED")}</span>
                    <strong>{formatDate(data.updatedAt)}</strong>
                  </div>
                </div>
                <Button
                  variant="outlined"
                  startIcon={<RefreshRounded />}
                  disabled={query.isFetching}
                  onClick={() => void query.refetch()}
                >
                  {t("TRACK_REFRESH")}
                </Button>
              </section>
              <section
                className="min-w-0 rounded-[18px] border border-brand-line bg-white p-[22px] shadow-[0_10px_40px_#3a1f5d05] sm:rounded-[22px] sm:p-28"
                aria-labelledby="tracking-history-title"
              >
                <div className="flex items-center gap-12 font-bold leading-[1.6] [&_h2]:m-0 [&_h2]:text-18 [&_h2]:font-bold [&_p]:mt-4 [&_p]:text-12 [&_p]:font-normal [&_p]:text-brand-muted">
                  <span className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-12 bg-brand-purple-50 text-brand-purple-600">
                    <Inventory2Outlined />
                  </span>
                  <div>
                    <h2 id="tracking-history-title">{t("TRACK_HISTORY")}</h2>
                    <p>{t("TRACK_HISTORY_HINT")}</p>
                  </div>
                </div>
                {events.length ? (
                  <ol className="mt-[30px] list-none p-0 [&>li]:relative [&>li]:flex [&>li]:min-h-96 [&>li]:items-start [&>li]:gap-12 [&>li]:pb-24 sm:[&>li]:gap-16 [&>li:not(:last-child)]:before:absolute [&>li:not(:last-child)]:before:top-[38px] [&>li:not(:last-child)]:before:bottom-0 [&>li:not(:last-child)]:before:[inset-inline-start:18px] [&>li:not(:last-child)]:before:w-2 [&>li:not(:last-child)]:before:bg-brand-line [&>li:not(:last-child)]:before:content-[''] [&_h3]:mt-[3px] [&_h3]:mb-6 [&_h3]:text-14 [&_h3]:font-bold [&_time]:block [&_time]:text-12 [&_time]:leading-[1.8] [&_time]:text-brand-muted [&>li>div>span]:text-12 [&>li>div>span]:leading-[1.8] [&>li>div>span]:text-brand-muted">
                    {events.map((event, index) => (
                      <li key={`${event.type}-${event.date || ""}-${index}`}>
                        <span
                          className={`relative z-10 grid h-[38px] w-[38px] shrink-0 place-items-center rounded-full ${toPublicTrackingEventTypeColor(event.type)}`}
                        >
                          {event.type === publicTrackingEventType.delivered ? (
                            <CheckCircleOutline fontSize="small" />
                          ) : (
                            <LocalShippingOutlined fontSize="small" />
                          )}
                        </span>
                        <div>
                          <h3>
                            {t(toPublicTrackingEventTypeTitle(event.type))}
                          </h3>
                          {event.date ? (
                            <time dateTime={event.date}>
                              {formatDate(event.date)}
                            </time>
                          ) : (
                            <span>{t("TRACK_DATE_UNAVAILABLE")}</span>
                          )}
                          {index === 0 && (
                            <span className="!mt-6 inline-block rounded-6 bg-brand-purple-50 px-9 py-1 !text-10 !text-brand-purple-600">
                              {t("TRACK_LATEST")}
                            </span>
                          )}
                        </div>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <div className="px-16 py-[46px] text-center text-brand-muted [&>h3]:mt-16 [&>h3]:mb-8 [&>h3]:text-16 [&>h3]:text-brand-purple-700 [&>p]:m-0 [&>p]:text-13 [&>p]:leading-[1.9]">
                    <ScheduleRounded />
                    <h3>{t("TRACK_NO_EVENTS")}</h3>
                    <p>{t("TRACK_NO_EVENTS_HINT")}</p>
                  </div>
                )}
                <p className="m-0 border-t border-[#eee9f4] pt-[18px] text-12 leading-[1.9] text-brand-muted">
                  {t("TRACK_DATA_NOTE")}
                </p>
              </section>
            </div>
          )}
          {!awb && !data && (
            <section className="mx-auto max-w-[600px] px-24 pt-32 pb-16 text-center text-brand-muted [&>h2]:mt-20 [&>h2]:mb-8 [&>h2]:text-[21px] [&>h2]:font-bold [&>h2]:text-brand-purple-700 [&>p]:m-0 [&>p]:text-14 [&>p]:leading-[1.9]">
              <span className="mx-auto grid h-64 w-64 place-items-center rounded-20 bg-brand-mint-50 text-brand-mint-700">
                <Inventory2Outlined />
              </span>
              <h2>{t("TRACK_READY")}</h2>
              <p>{t("TRACK_READY_HINT")}</p>
            </section>
          )}
        </div>
        <footer className="flex flex-wrap justify-between gap-12 pt-[30px] pb-24 text-11 text-brand-muted sm:text-12 [&>a]:text-brand-purple-600 [&>a]:underline [&>a]:underline-offset-4">
          <span>© {new Date().getFullYear()} Ashamco Express</span>
          <a href={privacyPolicyUrl} target="_blank" rel="noreferrer">
            {t("TRACK_PRIVACY")}
          </a>
        </footer>
      </div>
    </div>
  );
}
