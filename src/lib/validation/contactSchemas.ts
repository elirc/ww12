/**
 * What this file does: Validates contact-route params for timeline lookups.
 * What calls it: Contact timeline API route.
 * What it calls: Zod only.
 * Junior pitfall: Forgetting to validate route params makes it too easy to treat arbitrary strings as primary keys and accidentally widen repository queries.
 */
import { z } from "zod";

export const contactIdParamsSchema = z.object({
  contactId: z.string().cuid(),
});
