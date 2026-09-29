/**
 * What this file does: Provides reusable route-level role guards before requests reach business logic.
 * What calls it: withAuth.ts and any route that wants a coarse role gate in addition to fine-grained service permissions.
 * What it calls: The RBAC permission map and AppError helpers.
 * Junior pitfall: Checking permissions only in the UI would make a hidden button look secure while the API remains wide open.
 */
import type { OrganizationRole, Permission, SessionUser } from "@/types/domain";
import { assertPermission } from "@/lib/auth/permissions";
import { forbidden } from "@/lib/http/errors";

export function ensureAnyRole(session: SessionUser, allowedRoles: OrganizationRole[]) {
  if (session.platformRole === "PLATFORM_ADMIN") {
    return;
  }

  if (!allowedRoles.includes(session.organizationRole)) {
    throw forbidden(`Role ${session.organizationRole} cannot access this route.`);
  }
}

export function ensurePermission(session: SessionUser, permission: Permission) {
  assertPermission(session, permission);
}
