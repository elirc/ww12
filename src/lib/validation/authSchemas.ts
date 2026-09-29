/**
 * What this file does: Defines the login request boundary.
 * What calls it: The login API route before authService.ts is invoked.
 * What it calls: Shared Zod primitives only.
 * Junior pitfall: Accepting unconstrained credential payloads lets empty strings and malformed emails drift into the auth service.
 */
import { z } from "zod";

export const loginSchema = z.object({
  email: z.email().trim().toLowerCase(),
  password: z.string().min(8).max(128),
});
