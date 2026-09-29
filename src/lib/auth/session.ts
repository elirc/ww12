/**
 * What this file does: Creates, verifies, and destroys cookie-backed sessions stored in the database.
 * What calls it: Auth routes, server-rendered pages, and withAuth.ts for every protected API request.
 * What it calls: sessionRepository.ts, userRepository.ts, Next cookies helpers, and crypto token hashing.
 * Junior pitfall: Trusting raw cookie contents without a server-side lookup would let anyone forge org context and role claims.
 */
import { createHash, randomBytes } from "node:crypto";
import { addHours, isAfter } from "date-fns";
import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, SESSION_DURATION_HOURS } from "@/lib/config";
import { unauthorized } from "@/lib/http/errors";
import { sessionRepository } from "@/repositories/sessionRepository";
import type { SessionUser } from "@/types/domain";

function hashSessionToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function toSessionUser(sessionRecord: Awaited<ReturnType<typeof sessionRepository.findByTokenHash>>) {
  if (!sessionRecord || !sessionRecord.user.organizationRole) {
    return null;
  }

  return {
    userId: sessionRecord.user.id,
    organizationId: sessionRecord.organizationId,
    email: sessionRecord.user.email,
    name: sessionRecord.user.name,
    platformRole: sessionRecord.user.platformRole,
    organizationRole: sessionRecord.user.organizationRole,
  } satisfies SessionUser;
}

export async function createUserSession(userId: string, organizationId: string) {
  const rawToken = randomBytes(32).toString("hex");
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = addHours(new Date(), SESSION_DURATION_HOURS);

  await sessionRepository.create({
    userId,
    organizationId,
    tokenHash,
    expiresAt,
  });

  return { rawToken, expiresAt };
}

export async function getSessionFromToken(rawToken: string | null | undefined) {
  if (!rawToken) {
    return null;
  }

  const tokenHash = hashSessionToken(rawToken);
  const sessionRecord = await sessionRepository.findByTokenHash(tokenHash);

  if (!sessionRecord) {
    return null;
  }

  if (isAfter(new Date(), sessionRecord.expiresAt)) {
    await sessionRepository.deleteByTokenHash(tokenHash);
    return null;
  }

  return toSessionUser(sessionRecord);
}

export async function requirePageSession() {
  const cookieStore = await cookies();
  const session = await getSessionFromToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);

  if (!session) {
    throw unauthorized();
  }

  return session;
}

export async function destroySessionByToken(rawToken: string | null | undefined) {
  if (!rawToken) {
    return;
  }

  await sessionRepository.deleteByTokenHash(hashSessionToken(rawToken));
}
