import { useAppSelector } from "app/store/hooks";
import { selectUser } from "src/app/auth/user/store/userSlice";
import { requiresContactVerification } from "src/app/auth/permissions";
import { useGetMyKycQuery } from "../KycApi";
import { KycState, requiresKyc, resolveKycState } from "../Utils";

export type KycStatus = "inactive" | "loading" | "error" | KycState;

/**
 * Current merchant's verification status. `inactive` for staff, guests and
 * accounts that cannot use the platform yet (blocked/unregistered/unverified
 * contacts). Uses currentData so another account's cached result is never shown.
 */
export default function useKycStatus(options?: { fresh?: boolean }) {
  const user = useAppSelector(selectUser);
  const active =
    requiresKyc(user) &&
    Boolean(user.id) &&
    user.isRegistered !== false &&
    !user.isBlocked &&
    !requiresContactVerification(user);
  const query = useGetMyKycQuery(user?.id, {
    skip: !active,
    refetchOnMountOrArgChange: options?.fresh ? true : undefined,
  });
  let status: KycStatus = "inactive";
  if (active) {
    if (query.isError && !query.currentData) status = "error";
    else if (!query.currentData) status = "loading";
    else status = resolveKycState(query.currentData.results, user.id);
  }
  return {
    status,
    approved: status === "approved",
    isFetching: query.isFetching,
    refetch: query.refetch,
  };
}
