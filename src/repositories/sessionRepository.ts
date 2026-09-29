/**
 * What this file does: Owns database access for persisted sessions.
 * What calls it: session.ts and authService.ts.
 * What it calls: Prisma through the shared db client.
 * Junior pitfall: Storing raw session tokens instead of hashes turns a harmless database read leak into instant account takeover.
 */
import { prisma } from "@/lib/db";

export const sessionRepository = {
  create(input: {
    userId: string;
    organizationId: string;
    tokenHash: string;
    expiresAt: Date;
  }) {
    return prisma.session.create({
      data: input,
    });
  },

  findByTokenHash(tokenHash: string) {
    return prisma.session.findUnique({
      where: { tokenHash },
      include: {
        user: true,
      },
    });
  },

  deleteByTokenHash(tokenHash: string) {
    return prisma.session.deleteMany({
      where: { tokenHash },
    });
  },
};
