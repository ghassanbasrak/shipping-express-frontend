import FusePageCarded from "@fuse/core/FusePageCarded";
import useThemeMediaQuery from "@fuse/hooks/useThemeMediaQuery";
import KycRequestsHeader from "./KycRequestsHeader";
import KycRequestsTable from "./KycRequestsTable";

export default function KycRequests() {
  const isMobile = useThemeMediaQuery((theme) => theme.breakpoints.down("lg"));
  return (
    <FusePageCarded
      header={<KycRequestsHeader />}
      content={<KycRequestsTable />}
      scroll={isMobile ? "normal" : "content"}
    />
  );
}
