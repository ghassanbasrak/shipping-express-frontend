import { useEffect, useState } from "react";
import { useAppSelector } from "app/store/hooks";
import { selectUser } from "src/app/auth/user/store/userSlice";
import { useGetStorageSubscriptionQuery } from "../StorageSubscriptionsApi";
import { hasActiveStorageSubscription } from "../../storage-app/Utils";
import { storageEnabled } from "../../storage-app/storageConfig";

/** Entitlement comes only from the current account's server subscription. */
export default function useMerchantStorageAccess() {
  const user = useAppSelector(selectUser);
  const enabled = storageEnabled && user?.role === "user";
  const query = useGetStorageSubscriptionQuery(user?.id, {
    skip: !enabled,
    refetchOnMountOrArgChange: true,
    refetchOnFocus: true,
    refetchOnReconnect: true,
  });
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!enabled) return;
    const expires = Date.parse(query.currentData?.endsAt || "");
    const remaining = expires - Date.now();
    const timer = setTimeout(
      () => setNow(Date.now()),
      remaining > 0 ? Math.min(remaining + 1, 30000) : 30000,
    );
    return () => clearTimeout(timer);
  }, [enabled, query.currentData?.endsAt, now]);
  const active =
    enabled &&
    !query.isError &&
    hasActiveStorageSubscription(
      query.currentData,
      user.id,
      Math.max(now, Date.now()),
    );
  return { enabled, active, query };
}
