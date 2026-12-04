import type { User } from "./index";
import userRoles from "../userRoles";

export const toUserRoleTitle = (role?: string) =>
  ({
    [userRoles.admin]: "ADMIN",
    [userRoles.employee]: "EMPLOYEE",
    [userRoles.user]: "USER",
  })[role || ""] ||
  role ||
  "";

export const userAccountSubtitle = (
  user: User | undefined,
  t: (key: string) => string,
) =>
  !user
    ? ""
    : user.role === userRoles.user
      ? user.reference || "—"
      : t(toUserRoleTitle(user.role));
