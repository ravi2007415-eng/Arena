import type { UserRole } from "./arena-types";

export type Permission = "view:public" | "save:items" | "publish:match_notice" | "moderate:reports";

const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  viewer: ["view:public", "save:items"],
  player: ["view:public", "save:items"],
  team_manager: ["view:public", "save:items"],
  referee: ["view:public", "save:items"],
  organizer: ["view:public", "save:items", "publish:match_notice"],
  admin: ["view:public", "save:items", "publish:match_notice", "moderate:reports"],
  super_admin: ["view:public", "save:items", "publish:match_notice", "moderate:reports"],
};

export function hasPermission(role: UserRole | undefined, permission: Permission): boolean {
  return !role ? permission === "view:public" : ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function canAccessOrganizer(role: UserRole | undefined): boolean {
  return hasPermission(role, "publish:match_notice");
}

export function canAccessAdmin(role: UserRole | undefined): boolean {
  return hasPermission(role, "moderate:reports");
}
