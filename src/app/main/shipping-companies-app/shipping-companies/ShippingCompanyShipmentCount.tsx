import { useTranslation } from "react-i18next";
import { useAppSelector } from "app/store/hooks";
import { selectUser } from "src/app/auth/user/store/userSlice";
import { hasOperationPermission } from "src/app/auth/permissions";
import { useGetShipmentsQuery } from "../../shipments-app/ShipmentsApi";
import IShippingCompany from "../models/IShippingCompany";

/** Use the existing scoped list total when the carrier response omits its aggregate. */
export default function ShippingCompanyShipmentCount({
  company,
}: {
  company: IShippingCompany;
}) {
  const { t } = useTranslation("shippingCompaniesApp");
  const user = useAppSelector(selectUser);
  const supplied =
    Number.isFinite(company.shipmentsCount) && company.shipmentsCount >= 0;
  const query = useGetShipmentsQuery(
    { page: 0, pageSize: 1, shippingCompanyIdFilter: company.id },
    {
      skip:
        supplied ||
        !company.id ||
        !hasOperationPermission("shipments", "view", user),
      refetchOnMountOrArgChange: true,
    },
  );
  const value = supplied
    ? company.shipmentsCount
    : query.isError
      ? undefined
      : query.currentData?.total;
  return (
    <span title={query.isError ? t("SHIPMENT_COUNT_UNAVAILABLE") : undefined}>
      {query.isFetching && value == null ? "…" : value ?? "—"}
    </span>
  );
}
