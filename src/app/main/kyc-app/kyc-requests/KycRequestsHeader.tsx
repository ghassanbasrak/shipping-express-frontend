import FeatureHeader, {
  FeatureHeaderRow,
  FeatureHeaderHeading,
  FeatureHeaderToolbar,
  FeatureHeaderFilter,
} from "app/shared-components/feature-header/FeatureHeader";
import { Alert, Button, Input } from "@mui/material";
import { useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import FuseSvgIcon from "@fuse/core/FuseSvgIcon";
import { FilterTypes } from "app/shared-components/filter-icon/Utils";
import { useAppDispatch, useAppSelector } from "app/store/hooks";
import { selectUser } from "src/app/auth/user/store/userSlice";
import { GetKycRequestsApiArg, useGetKycUserQuery } from "../KycApi";
import {
  canViewKycRequests,
  kycStatus,
  kycUserTypes,
  toKycStatusTitle,
  toKycUserTypeTitle,
} from "../Utils";
import {
  newKycInstance,
  selectKycFilters,
  setKycSearchText,
  setKycStatusFilter,
  setKycUserIdFilter,
  setKycUserTypeFilter,
} from "../store/kycSlice";

export default function KycRequestsHeader() {
  const { t } = useTranslation("kycApp"),
    dispatch = useAppDispatch(),
    user = useAppSelector(selectUser),
    { userId = "all" } = useParams();
  const filters = useSelector(selectKycFilters) as GetKycRequestsApiArg;
  const canView = canViewKycRequests(user);
  const selectedUser = useGetKycUserQuery(filters.userIdFilter, {
    skip: !canView || !filters.userIdFilter || filters.userIdFilter === "all",
  });
  const label = (option) =>
    option
      ? `${option.firstName || ""} ${option.lastName || ""} ${option.email || ""}`.trim()
      : "";
  return (
    <FeatureHeader>
      <FeatureHeaderRow>
        <div className="flex-1 min-w-0">
          <FeatureHeaderHeading feature="kyc-requests-app">
            {selectedUser.currentData
              ? `${t("KYC_REQUESTS_OF_MERCHANT")} "${label(selectedUser.currentData)}"`
              : t("KYC_REQUESTS")}
          </FeatureHeaderHeading>
        </div>
      </FeatureHeaderRow>
      <FeatureHeaderToolbar
        search={
          <Input
            className="text-12 min-h-36 flex-1"
            disableUnderline
            fullWidth
            value={filters.searchText}
            placeholder={t("SEARCH_KYC_REQUESTS")}
            onChange={(event) => dispatch(setKycSearchText(event))}
            inputProps={{
              "aria-label": t("SEARCH_KYC_REQUESTS"),
              "data-testid": "kyc-requests-search",
            }}
          />
        }
      >
        <FeatureHeaderFilter
          componentProps={{
            color: "primary",
            "aria-label": t("FILTER_REQUESTS"),
            "data-testid": "kyc-requests-filters",
            children: <FuseSvgIcon>heroicons-outline:filter</FuseSvgIcon>,
          }}
          filters={[
            {
              type: FilterTypes.autocomplete as const,
              title: t("MERCHANT"),
              placeholder: t("SELECT_SINGLE_MERCHANT"),
              value:
                filters.userIdFilter === "all" ? null : filters.userIdFilter,
              onChange: (value) => dispatch(setKycUserIdFilter(value)),
              getItemUrl: "v1/users",
              getItemsUrl: "v1/users?type=user",
              getOptionLabel: label,
              closeOnChange: false,
            },
            {
              type: FilterTypes.dropdown,
              title: t("STATUS"),
              value: filters.statusFilter,
              onChange: (value) => dispatch(setKycStatusFilter(value)),
              items: [
                { label: t("ALL"), value: "all" },
                ...Object.values(kycStatus).map((value) => ({
                  label: t(toKycStatusTitle(value)),
                  value,
                })),
              ],
              closeOnChange: false,
            },
            {
              type: FilterTypes.dropdown,
              title: t("ACCOUNT_TYPE"),
              value: filters.userTypeFilter,
              onChange: (value) => dispatch(setKycUserTypeFilter(value)),
              items: [
                { label: t("ALL"), value: "all" },
                ...Object.values(kycUserTypes).map((value) => ({
                  label: t(toKycUserTypeTitle(value)),
                  value,
                })),
              ],
              closeOnChange: false,
            },
          ]}
        />
        <Button
          startIcon={
            <FuseSvgIcon size={16}>heroicons-outline:refresh</FuseSvgIcon>
          }
          size="small"
          className="rounded-8 min-h-36 px-12 text-12 flex-1 sm:flex-initial whitespace-nowrap"
          color="primary"
          variant="outlined"
          onClick={() => dispatch(newKycInstance({ userIdFilter: userId }))}
        >
          {t("RESET_FILTERS")}
        </Button>
      </FeatureHeaderToolbar>
      {selectedUser.isError && (
        <Alert
          severity="error"
          action={
            <Button onClick={() => selectedUser.refetch()}>{t("RETRY")}</Button>
          }
        >
          {t("USER_LOOKUP_ERROR")}
        </Alert>
      )}
    </FeatureHeader>
  );
}
