import { lazy } from "react";
import i18next from "i18next";
import { FuseRouteConfigType } from "@fuse/utils/FuseUtils";
import authRoles from "src/app/auth/authRoles";
import en from "./i18n/en";
import ar from "./i18n/ar";
import tr from "./i18n/tr";
const KycRequests = lazy(() => import("./kyc-requests/KycRequests"));

i18next.addResourceBundle("en", "kycApp", en);
i18next.addResourceBundle("ar", "kycApp", ar);
i18next.addResourceBundle("tr", "kycApp", tr);
const KycAppConfig: FuseRouteConfigType = {
  routes: [
    {
      path: "kyc-requests/:userId",
      element: <KycRequests />,
      auth: authRoles.admin,
    },
  ],
};
export default KycAppConfig;
