import { User } from "./user";
export type Operation = "exist" | "view" | "create" | "update" | "delete";
const featurePaths: Record<string, string> = {
  transactions: "wallet",
  "cod-transactions": "cod",
};
export function hasOperationPermission(
  feature: string,
  operation: Operation,
  user: User | null,
) {
  if (!user || !["admin", "employee", "user"].includes(user.role)) return false;
  if (user.role === "employee" && !user.features?.length) return false;
  if (user.role === "user" || !user.features?.length) return true;
  const permission = user.features.find((item) => item.feature === feature);
  if (!permission) return false;
  return (
    operation === "exist" ||
    Boolean(
      permission[
        {
          view: "accessView",
          create: "accessCreate",
          update: "accessUpdate",
          delete: "accessDelete",
        }[operation]
      ],
    )
  );
}
export function hasPagePermission(pathname: string, user: User | null) {
  if (!user) return true; // Route auth determines guest access.
  if (!["admin", "employee", "user"].includes(user.role)) return false;
  const parts = pathname.split("/").filter(Boolean);
  const first = parts[0];
  if (first === "storage" && user.role !== "user") {
    if (user.role === "admin") return true;
    const feature = {
      warehouses: "warehouses",
      products: "storage-products",
      "supply-requests": "supply-requests",
    }[parts[1]];
    return (
      !!feature &&
      hasOperationPermission(feature, "view", user) &&
      (parts[2] !== "new" || hasOperationPermission(feature, "create", user))
    );
  }
  if (user.role === "user")
    return !pathname.includes("affiliate") || Boolean(user.isAffiliate);
  const publicPaths = [
    "home",
    "profile",
    "edit-profile",
    "sign-in",
    "sign-in-phone",
    "otp-code-sent",
    "sign-up",
    "register",
    "register-profile",
    "verify-contacts",
    "blocked",
    "sign-out",
    "logout",
    "forgot-password",
    "reset-password",
    "reset-code-sent",
    "maintenance",
    "error",
    "pages",
    "privacy-policy",
    "delete-account",
    "delete-my-account",
    "shipping-price-calculator",
  ];
  if (
    !first ||
    publicPaths.includes(first) ||
    (user.role === "admin" && !user.features?.length)
  )
    return true;
  if (!user.features?.length) return false;
  if (
    [
      "countries",
      "states",
      "cities",
      "logs",
      "kyc-requests",
      "shipment-reports",
    ].includes(first) &&
    user.role === "admin"
  )
    return true;
  if (first === "transaction-reports")
    return user.features.some((p) =>
      ["transactions", "cod-transactions"].includes(p.feature),
    );
  if (first === "transactions" && parts[2] === "all" && parts[3] === "new") {
    return (
      hasOperationPermission("merchants", "update", user) &&
      ["transactions", "cod-transactions"].some((f) =>
        hasOperationPermission(f, "create", user),
      )
    );
  }
  const path = first === "transactions" ? parts[2] : first;
  return user.features.some(
    (p) =>
      (featurePaths[p.feature] || p.feature) === path &&
      (!["new", "invite"].includes(parts.slice(-1)[0]) || p.accessCreate),
  );
}
export function accountDestination(user: User | null) {
  if (!user) return "/sign-in";
  if (user.isBlocked) return "/blocked";
  if (!user.isRegistered) return "/register";
  if (requiresContactVerification(user)) return "/verify-contacts";
  return "/home";
}
export const requiresContactVerification = (user: User | null) =>
  user?.role === "user" &&
  (user.phoneVerified !== true || user.emailVerified !== true);
