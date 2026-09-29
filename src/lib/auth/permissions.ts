/**
 * What this file does: Centralizes RBAC permission mapping from org roles to product actions.
 * What calls it: withRole.ts for route-level checks and service methods for business-operation checks.
 * What it calls: AppError helpers only.
 * Junior pitfall: Sprinkling `if (role === ...)` checks around services and UI makes it impossible to audit authorization coverage later.
 */
import type { OrganizationRole, Permission, SessionUser } from "@/types/domain";
import { forbidden } from "@/lib/http/errors";

const permissionMatrix: Record<Permission, OrganizationRole[]> = {
  "inbox:view": ["ORG_ADMIN", "SUPPORT_LEAD", "AGENT", "VIEWER", "BOT"],
  "conversation:reply": ["ORG_ADMIN", "SUPPORT_LEAD", "AGENT", "BOT"],
  "conversation:note": ["ORG_ADMIN", "SUPPORT_LEAD", "AGENT", "BOT"],
  "conversation:assign": ["ORG_ADMIN", "SUPPORT_LEAD"],
  "conversation:status": ["ORG_ADMIN", "SUPPORT_LEAD", "AGENT", "BOT"],
  "contact:viewTimeline": ["ORG_ADMIN", "SUPPORT_LEAD", "AGENT", "VIEWER", "BOT"],
  "cannedResponse:view": ["ORG_ADMIN", "SUPPORT_LEAD", "AGENT", "VIEWER", "BOT"],
  "cannedResponse:create": ["ORG_ADMIN", "SUPPORT_LEAD", "AGENT"],
};

export function hasPermission(session: SessionUser, permission: Permission) {
  if (session.platformRole === "PLATFORM_ADMIN") {
    return true;
  }

  return permissionMatrix[permission].includes(session.organizationRole);
}

export function assertPermission(session: SessionUser, permission: Permission) {
  if (!hasPermission(session, permission)) {
    throw forbidden(`Role ${session.organizationRole} cannot perform ${permission}.`);
  }
}
