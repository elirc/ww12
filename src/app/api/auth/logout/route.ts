/**
 * What this file does: Invalidates the current session and clears the auth cookie.
 * What calls it: src/components/inbox/inbox-page-client.tsx.
 * What it calls: session.ts and response helpers.
 * Junior pitfall: Clearing only the cookie without deleting the stored session leaves a still-valid server token behind.
 */
import { NextRequest } from "next/server";
import { destroySessionByToken } from "@/lib/auth/session";
import { SESSION_COOKIE_NAME } from "@/lib/config";
import { ok } from "@/lib/http/responses";

export async function POST(request: NextRequest) {
  const rawToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  await destroySessionByToken(rawToken);

  const response = ok({ success: true });
  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    expires: new Date(0),
    path: "/",
  });

  return response;
}
