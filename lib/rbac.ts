import type { UserRole } from "./arena-types";

export type Permission =
  | "view:public"
  | "save:items"
  | "submit:fixture"
  | "manage:tournaments"
  | "manage:teams"
  | "score:live"
  | "approve:fixtures"
  | "manage:users"
  | "manage:reports"
  | "view:audit";

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  viewer: ["view:public", "save:items"],
  player: ["view:public", "save:items", "submit:fixture"],
  team_manager: ["view:public", "save:items", "manage:teams", "submit:fixture"],
  organizer: [
    "view:public",
    "save:items",
    "submit:fixture",
    "manage:tournaments",
    "manage:teams",
    "score:live",
  ],
  referee: ["view:public", "save:items", "score:live"],
  admin: [
    "view:public",
    "save:items",
    "submit:fixture",
    "manage:tournaments",
    "manage:teams",
    "score:live",
    "approve:fixtures",
    "manage:users",
    "manage:reports",
    "view:audit",
  ],
  super_admin: [
    "view:public",
    "save:items",
    "submit:fixture",
    "manage:tournaments",
    "manage:teams",
    "score:live",
    "approve:fixtures",
    "manage:users",
    "manage:reports",
    "view:audit",
  ],
};

export function hasPermission(role: UserRole | undefined, permission: Permission): boolean {
  if (!role) return permission === "view:public";
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function canAccessOrganizer(role: UserRole | undefined): boolean {
  return hasPermission(role, "manage:tournaments");
}

export function canAccessReferee(role: UserRole | undefined): boolean {
  return hasPermission(role, "score:live");
}

export function canAccessAdmin(role: UserRole | undefined): boolean {
  return hasPermission(role, "approve:fixtures");
}
