/**
 * What this file does: Handles login credential verification and session creation.
 * What calls it: src/app/api/auth/login/route.ts.
 * What it calls: userRepository.ts, password.ts, and session.ts.
 * Junior pitfall: Returning different error messages for "email not found" and "bad password" helps attackers enumerate real accounts.
 */
import { verifyPassword } from "@/lib/auth/password";
import { createUserSession } from "@/lib/auth/session";
import { unauthorized } from "@/lib/http/errors";
import { userRepository } from "@/repositories/userRepository";

export const authService = {
  async login(input: { email: string; password: string }) {
    const user = await userRepository.findActiveByEmail(input.email);

    if (!user || !user.organizationId || !user.organizationRole) {
      throw unauthorized("Invalid email or password.");
    }

    const passwordMatches = await verifyPassword(input.password, user.passwordHash);

    if (!passwordMatches) {
      throw unauthorized("Invalid email or password.");
    }

    // ⚠️ SENIOR NOTE: Session creation happens only after both org membership and password verification succeed; otherwise we could mint orphaned sessions.
    const session = await createUserSession(user.id, user.organizationId);

    return {
      viewer: {
        userId: user.id,
        organizationId: user.organizationId,
        email: user.email,
        name: user.name,
        platformRole: user.platformRole,
        organizationRole: user.organizationRole,
      },
      session,
    };
  },
};
