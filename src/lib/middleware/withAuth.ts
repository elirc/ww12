/**
 * What this file does: Wraps protected route handlers with session lookup, optional coarse role guards, and shared error handling.
 * What calls it: Every authenticated API route in src/app/api.
 * What it calls: session.ts, withRole.ts, and handleRouteError().
 * Junior pitfall: Repeating auth boilerplate in every route causes subtle inconsistencies, especially around 401 vs 403 behavior.
 */
import type { NextRequest } from "next/server";
import { handleRouteError } from "@/lib/http/responses";
import { getSessionFromToken } from "@/lib/auth/session";
import { SESSION_COOKIE_NAME } from "@/lib/config";
import { unauthorized } from "@/lib/http/errors";
import { ensureAnyRole } from "@/lib/middleware/withRole";
import type { OrganizationRole, SessionUser } from "@/types/domain";

type HandlerContext<TParams extends Record<string, string>> = {
  params: Promise<TParams>;
};

type AuthedHandler<TParams extends Record<string, string>> = (
  request: NextRequest,
  context: HandlerContext<TParams>,
  session: SessionUser,
) => Promise<Response>;

export function withAuth<TParams extends Record<string, string>>(
  handler: AuthedHandler<TParams>,
  options?: { roles?: OrganizationRole[] },
) {
  return async (request: NextRequest, context: HandlerContext<TParams>) => {
    try {
      const rawToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
      const session = await getSessionFromToken(rawToken);

      if (!session) {
        throw unauthorized();
      }

      if (options?.roles?.length) {
        ensureAnyRole(session, options.roles);
      }

      return await handler(request, context, session);
    } catch (error) {
      return handleRouteError(error);
    }
  };
}
