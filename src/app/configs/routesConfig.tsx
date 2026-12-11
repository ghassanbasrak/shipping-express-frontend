import FuseUtils from "@fuse/utils";
import FuseLoading from "@fuse/core/FuseLoading";
import { Navigate } from "react-router-dom";
import settingsConfig from "app/configs/settingsConfig";
import { FuseRouteConfigsType, FuseRoutesType } from "@fuse/utils/FuseUtils";
import AuthAppConfigs from "../main/auth-app/AuthAppConfigs";
import CommonConfigs from "../main/common/CommonConfigs";

import HomeAppConfig from "../main/home-app/HomeAppConfig";

import CountriesAppConfig from "../main/countries-app/CountriesAppConfig";

import ShippingCompaniesAppConfig from "../main/shipping-companies-app/ShippingCompaniesAppConfig";

import StatesAppConfig from "../main/states-app/StatesAppConfig";
import CitiesAppConfig from "../main/cities-app/CitiesAppConfig";

import AdminsAppConfig from "../main/admins-app/AdminsAppConfig";

import CouponsAppConfig from "../main/coupons-app/CouponsAppConfig";
import AlertsAppConfig from "../main/alerts-app/AlertsAppConfig";

import ShipmentUsersAppConfig from "../main/shipment-users-app/ShipmentUsersAppConfig";

import ApplicationsAppConfig from "../main/applications-app/ApplicationsAppConfig";

import BankTransfersAppConfig from "../main/bank-transfers-app/BankTransfersAppConfig";
import KycAppConfig from "../main/kyc-app/KycAppConfig";

import AffiliateWithdrawRequestsAppConfig from "../main/affiliate-withdraw-requests-app/AffiliateWithdrawRequestsAppConfig";

import MerchantStatisticsAppConfig from "../main/merchant-statistics-app/MerchantStatisticsAppConfig";

import TransactionsAppConfig from "../main/transactions-app/TransactionsAppConfig";
import TransactionReportsAppConfig from "../main/transaction-reports-app/TransactionReportsAppConfig";

import PublicTrackingConfig from "../main/shipments-app/PublicTrackingConfig";
import ShipmentsAppConfig from "../main/shipments-app/ShipmentsAppConfig";

import CancelShipmentRequestsAppConfig from "../main/cancel-shipment-requests-app/CancelShipmentRequestsAppConfig";
import MerchantDuesAppConfig from "../main/merchant-dues-app/MerchantDuesAppConfig";

import WithdrawRequestsAppConfig from "../main/withdraw-requests-app/WithdrawRequestsAppConfig";
import LogsConfig from "../main/logs-app/LogsConfig";

import PaymentsAppConfig from "../main/payments-app/PaymentsAppConfig";
import PaymentAppConfig from "../main/payment-app/PaymentAppConfig";
import MerchantsAppConfig from "../main/merchants-app/MerchantsAppConfig";
import AffiliateMerchantsAppConfig from "../main/affiliate-merchants-app/AffiliateMerchantsAppConfig";
import DashboardPageConfig from "../main/dashboard/DashboardPageConfig";
import ShipmentReportsAppConfig from "../main/shipment-reports-app/ShipmentReportsAppConfig";
import StorageSubscriptionsAppConfig from "../main/storage-subscriptions-app/StorageSubscriptionsAppConfig";
import StorageAppConfig from "../main/storage-app/StorageAppConfig";
const routeConfigs: FuseRouteConfigsType = [
  PublicTrackingConfig,
  StorageAppConfig,
  StorageSubscriptionsAppConfig,
  DashboardPageConfig,
  ShipmentReportsAppConfig,
  AffiliateMerchantsAppConfig,
  ...CommonConfigs,
  ...AuthAppConfigs,
  HomeAppConfig,
  MerchantsAppConfig,
  PaymentsAppConfig,
  PaymentAppConfig,
  WithdrawRequestsAppConfig,
  LogsConfig,
  CancelShipmentRequestsAppConfig,
  MerchantDuesAppConfig,
  ShipmentsAppConfig,
  TransactionsAppConfig,
  TransactionReportsAppConfig,
  MerchantStatisticsAppConfig,
  CountriesAppConfig,
  StatesAppConfig,
  CitiesAppConfig,
  ShippingCompaniesAppConfig,
  AdminsAppConfig,
  CouponsAppConfig,
  AlertsAppConfig,
  ShipmentUsersAppConfig,
  ApplicationsAppConfig,
  BankTransfersAppConfig,
  AffiliateWithdrawRequestsAppConfig,
  KycAppConfig,
];

/**
 * The routes of the application.
 */
const routes: FuseRoutesType = [
  ...FuseUtils.generateRoutesFromConfigs(
    routeConfigs,
    settingsConfig.defaultAuth,
  ),
  {
    path: "/",
    element: <Navigate to="/home" replace />,
    auth: settingsConfig.defaultAuth,
  },
  {
    path: "loading",
    element: <FuseLoading />,
  },
  {
    path: "*",
    auth: null,
    element: <Navigate to="error/404" />,
  },
];

export default routes;
