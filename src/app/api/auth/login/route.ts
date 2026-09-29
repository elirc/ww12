/**
 * What this file does: Accepts login credentials, verifies them, and issues the session cookie.
 * What calls it: src/components/auth/login-form.tsx.
 * What it calls: authService.ts, authSchemas.ts, and response helpers.
 * Junior pitfall: Setting auth cookies inside the client instead of the server would expose session secrets to JavaScript and weaken the boundary.
 */
import { NextRequest } from "next/server";
import { authService } from "@/services/authService";
import { SESSION_COOKIE_NAME } from "@/lib/config";
import { parseJsonBody } from "@/lib/http/request";
import { handleRouteError, ok } from "@/lib/http/responses";
import { loginSchema } from "@/lib/validation/authSchemas";

export async function POST(request: NextRequest) {
  try {
    const input = await parseJsonBody(request, loginSchema);
    const result = await authService.login(input);
    const response = ok({ viewer: result.viewer });

    response.cookies.set({
      name: SESSION_COOKIE_NAME,
      value: result.session.rawToken,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      expires: result.session.expiresAt,
      path: "/",
    });

    return response;
  } catch (error) {
    return handleRouteError(error);
  }
}
