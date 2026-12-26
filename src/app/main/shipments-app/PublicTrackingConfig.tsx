import { lazy } from "react";
const PublicTracking = lazy(() => import("./public-tracking/PublicTracking"));
export default {
  auth: null,
  settings: {
    layout: {
      config: {
        navbar: { display: false },
        toolbar: { display: false },
        footer: { display: false },
        leftSidePanel: { display: false },
        rightSidePanel: { display: false },
      },
    },
  },
  routes: [
    { path: "tracking", element: <PublicTracking /> },
    { path: "track/:shipmentId/:trackingNumber", element: <PublicTracking /> },
  ],
};
