import { lazy } from "react";
import i18next from "i18next";
import authRoles from "src/app/auth/authRoles";
import en from "./i18n/en";
import ar from "./i18n/ar";
import tr from "./i18n/tr";
i18next.addResourceBundle("en", "shipmentReportsApp", en);
i18next.addResourceBundle("ar", "shipmentReportsApp", ar);
i18next.addResourceBundle("tr", "shipmentReportsApp", tr);
const ShipmentReports = lazy(
  () => import("./shipment-reports/ShipmentReports"),
);
export default {
  auth: authRoles.admin,
  routes: [{ path: "shipment-reports", element: <ShipmentReports /> }],
};
