import { Chip } from "@mui/material";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAppSelector } from "app/store/hooks";
import { selectUser } from "src/app/auth/user/store/userSlice";
import { useGetKycRequestsQuery } from "../KycApi";
import {
  canViewKycRequests,
  resolveKycState,
  toKycStatusTitle,
} from "../Utils";

/** Administrator-only KYC status row for a merchant profile, linking to the review list. */
export default function KycMerchantStatus({ merchantId }: { merchantId: string }) {
  const { t } = useTranslation("kycApp"),
    user = useAppSelector(selectUser),
    canView = canViewKycRequests(user);
  const query = useGetKycRequestsQuery(
    { page: 0, pageSize: 50, userIdFilter: merchantId },
    { skip: !canView || !merchantId },
  );
  if (!canView) return null;
  const state = query.currentData
    ? resolveKycState(query.currentData.results, merchantId)
    : undefined;
  return (
    <div className="flex justify-between gap-12" data-testid="merchant-kyc-status">
      <span className="mp-description">{t("KYC_STATUS")}</span>
      <Link to={`/kyc-requests/${encodeURIComponent(merchantId)}`}>
        <Chip
          size="small"
          color={state === "approved" ? "success" : state === "rejected" ? "error" : "default"}
          label={
            query.isError
              ? t("LOAD_ERROR")
              : !state
                ? "…"
                : state === "none"
                  ? t("KYC_NOT_SUBMITTED")
                  : t(toKycStatusTitle(state))
          }
        />
      </Link>
    </div>
  );
}
