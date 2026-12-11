import {
  Alert,
  Button,
  Chip,
  CircularProgress,
  Paper,
  Typography,
} from "@mui/material";
import { LocalShippingOutlined } from "@mui/icons-material";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import LanguageSwitcher from "app/theme-layouts/shared-components/LanguageSwitcher";
import { useGetPublicShipmentTrackingQuery } from "../ShipmentsApi";
import {
  shipmentStatus,
  toShipmentStatusColor,
  toShipmentStatusTitle,
} from "../Utils";

export default function PublicTracking() {
  const { t, i18n } = useTranslation("shipmentsApp");
  const { shipmentId = "", trackingNumber = "" } = useParams();
  const valid =
    /^[a-f0-9]{24}$/i.test(shipmentId) &&
    /^[\x21-\x7e]{1,80}$/.test(trackingNumber);
  const query = useGetPublicShipmentTrackingQuery(
    { shipmentId, trackingNumber },
    { skip: !valid, refetchOnMountOrArgChange: true },
  );
  const data = query.currentData;
  const knownStatus =
    data && Object.values(shipmentStatus).includes(data.status);
  const updated = data?.updatedAt ? new Date(data.updatedAt) : null;
  return (
    <main
      className="min-h-screen w-full bg-background-default p-16 sm:p-32 flex flex-col items-center"
      dir={i18n.dir()}
    >
      <header className="w-full max-w-lg flex items-center justify-between gap-16 py-16 mb-24">
        <img
          src="/brand/logos/ashamco-ar-primary.svg"
          alt="Ashamco Express"
          className="h-40 w-auto max-w-[180px] object-contain"
        />
        <LanguageSwitcher />
      </header>
      <Paper
        elevation={0}
        className="w-full max-w-lg p-24 sm:p-40 rounded-24 border border-divider"
      >
        <div className="mb-24 flex items-center gap-12">
          <LocalShippingOutlined color="primary" fontSize="large" />
          <div>
            <Typography component="h1" className="text-24 font-bold">
              {t("PUBLIC_TRACKING_TITLE")}
            </Typography>
            <Typography color="text.secondary" className="mt-4 text-13">
              {t("PUBLIC_TRACKING_SUBTITLE")}
            </Typography>
          </div>
        </div>
        {query.isFetching && (
          <div role="status" className="py-16 text-center">
            <CircularProgress
              size={28}
              aria-label={t("PUBLIC_TRACKING_LOADING")}
            />
          </div>
        )}
        {(!valid || query.isError) && (
          <Alert
            severity="warning"
            action={
              valid ? (
                <Button onClick={() => query.refetch()}>{t("RETRY")}</Button>
              ) : undefined
            }
          >
            {t("PUBLIC_TRACKING_UNAVAILABLE")}
          </Alert>
        )}
        {data && !query.isError && (
          <div className="space-y-24" data-testid="public-tracking-result">
            <div className="rounded-16 bg-primary-50 p-20">
              <Typography color="text.secondary" className="text-12 mb-8">
                {t("TRACKING_NUMBER")}
              </Typography>
              <bdi className="block break-all font-bold text-24" dir="ltr">
                {data.trackingNumber}
              </bdi>
            </div>
            <div className="flex justify-between items-center gap-16">
              <Typography color="text.secondary">
                {t("SHIPPING_COMPANY")}
              </Typography>
              <strong>{data.shippingCompanyName}</strong>
            </div>
            <div className="flex justify-between items-center gap-16">
              <Typography color="text.secondary">{t("STATUS")}</Typography>
              <Chip
                className={
                  knownStatus ? toShipmentStatusColor(data.status) : undefined
                }
                label={
                  knownStatus
                    ? t(toShipmentStatusTitle(data.status))
                    : t("PUBLIC_TRACKING_UNAVAILABLE")
                }
              />
            </div>
            {updated && Number.isFinite(updated.getTime()) && (
              <Typography
                color="text.secondary"
                className="text-12 border-t border-divider pt-20"
              >
                {t("PUBLIC_TRACKING_UPDATED")} ·{" "}
                {new Intl.DateTimeFormat(
                  i18n.language.startsWith("ar") ? "ar-SA" : "en-GB",
                  {
                    dateStyle: "medium",
                    timeStyle: "short",
                    timeZone: "Asia/Riyadh",
                  },
                ).format(updated)}
              </Typography>
            )}
          </div>
        )}
      </Paper>
      <Typography color="text.secondary" className="mt-24 text-12">
        Ashamco Express
      </Typography>
    </main>
  );
}
