import { hasOperationPermission } from "src/app/auth/permissions";
import type { User } from "src/app/auth/user";
import IKycRequest from "./models/IKycRequest";

export const kycRequestType = "authorization" as const;
export const kycStatus = {
  pending: "pending",
  approved: "approved",
  rejected: "rejected",
} as const;
/** Maps a `?status=` deep link to a list filter; anything unknown means "all". */
export const toKycStatusFilter = (value?: string | null): string =>
  (Object.values(kycStatus) as string[]).includes(value ?? "")
    ? (value as string)
    : "all";
export const kycUserTypes = {
  individual: "individual",
  company: "company",
  smallStore: "smallStore",
  other: "other",
} as const;
export type KycState = "none" | "pending" | "approved" | "rejected";

export const toKycStatusTitle = (status: string) =>
  ({ pending: "PENDING", approved: "CONFIRMED", rejected: "REFUSED" })[
    status
  ] || status;
export const toKycStatusColor = (status: string) =>
  ({
    pending: "bg-status-info-bg text-status-info-fg",
    approved: "bg-status-success-bg text-status-success-fg",
    rejected: "bg-status-error-bg text-status-error-fg",
  })[status] || "bg-status-muted-bg text-status-muted-fg";
export const toKycUserTypeTitle = (type?: string) =>
  ({
    individual: "INDIVIDUAL",
    company: "COMPANY",
    smallStore: "SMALL_STORE",
    other: "OTHER",
  })[type || ""] || "OTHER";

/**
 * Merchant-supplied document URLs are untrusted. Only http(s) values may be
 * rendered as links or accepted by the form; anything else (javascript:, data:)
 * is treated as plain text / invalid.
 */
export const safeHttpUrl = (value?: string | null): string | undefined => {
  if (!value) return undefined;
  try {
    const { protocol } = new URL(value);
    return protocol === "http:" || protocol === "https:" ? value : undefined;
  } catch {
    return undefined;
  }
};

/** Document links an administrator can open for a submission. */
export const kycDocumentKeys = [
  "ibanCertificateUrl",
  "identityUrl",
  "crUrl",
  "taxCertificateUrl",
  "freelanceDocumentUrl",
] as const;
export const toKycDocumentTitle = (key: string) =>
  ({
    ibanCertificateUrl: "IBAN_CERTIFICATE",
    identityUrl: "IDENTITY_DOCUMENT",
    crUrl: "CR_DOCUMENT",
    taxCertificateUrl: "TAX_CERTIFICATE",
    freelanceDocumentUrl: "FREELANCE_DOCUMENT",
  })[key] || key;

/** Only merchants are gated; staff and affiliates' staff views never are. */
export const requiresKyc = (user: User | null | undefined) =>
  user?.role === "user";

const time = (value?: string) => {
  const parsed = Date.parse(value || "");
  return Number.isNaN(parsed) ? 0 : parsed;
};

/**
 * Derives a merchant's verification state from their authorization requests.
 * Foreign records (explicit owner mismatch) are ignored. Approval wins over a
 * later pending/rejected resubmission, otherwise the newest request decides.
 */
export function resolveKycState(
  requests: IKycRequest[] | undefined,
  userId?: string,
): KycState {
  const own = (requests || []).filter(
    (request) =>
      request.type === kycRequestType &&
      (!userId ||
        !(request.userId || request.user?.id) ||
        (request.userId || request.user?.id) === userId),
  );
  if (!own.length) return "none";
  if (own.some((request) => request.status === kycStatus.approved))
    return "approved";
  const latest = [...own].sort(
    (a, b) => time(b.createdAt) - time(a.createdAt),
  )[0];
  return latest.status === kycStatus.pending ? "pending" : "rejected";
}

/** Administrator-only until the backend exposes a dedicated staff grant. */
export const canViewKycRequests = (user: User | null | undefined) =>
  user?.role === "admin";
export const canReviewKyc = (user: User | null | undefined, status: string) =>
  canViewKycRequests(user) && status === kycStatus.pending;
export const canViewMerchantProfile = (user: User) =>
  hasOperationPermission("merchants", "view", user);
