import { useState } from "react";
import { Navigate } from "react-router-dom";
import FusePageCarded from "@fuse/core/FusePageCarded";
import useThemeMediaQuery from "@fuse/hooks/useThemeMediaQuery";
import { useAppSelector } from "app/store/hooks";
import { selectUser } from "src/app/auth/user/store/userSlice";
import { canViewShipmentReports } from "../Utils";
import ShipmentReportsHeader from "./ShipmentReportsHeader";
import ShipmentReportsTable from "./ShipmentReportsTable";
import type { CarrierReportScope } from "../Utils";

export default function ShipmentReports() {
  const user = useAppSelector(selectUser),
    mobile = useThemeMediaQuery((theme) => theme.breakpoints.down("lg")),
    [period, setPeriod] = useState("month"),
    [scope, setScope] = useState<CarrierReportScope>("all");
  // Check access before mounting any query-owning component.
  if (!canViewShipmentReports(user)) return <Navigate to="/home" replace />;
  return (
    <FusePageCarded
      header={
        <ShipmentReportsHeader
          period={period}
          onPeriod={setPeriod}
          scope={scope}
          onScope={setScope}
        />
      }
      content={<ShipmentReportsTable period={period} scope={scope} />}
      scroll={mobile ? "normal" : "content"}
    />
  );
}
